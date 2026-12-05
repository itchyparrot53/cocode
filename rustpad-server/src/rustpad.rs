//! Eventually consistent server-side logic for Rustpad.

use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::time::Duration;

use anyhow::{bail, Context, Result};
use futures::prelude::*;
use log::{debug, info, warn};
use operational_transform::{Operation, OperationSeq};
use parking_lot::{Mutex, RwLock, RwLockUpgradableReadGuard};
use serde::{Deserialize, Serialize};
use tokio::sync::{broadcast, broadcast::error::RecvError, Notify};
use tokio::time::{self, Instant, MissedTickBehavior};
use warp::ws::{Message, WebSocket};

use crate::{database::PersistedDocument, ot::transform_index};

/// How often the server pings each client to keep proxies and load balancers
/// from closing idle connections.
const PING_INTERVAL: Duration = Duration::from_secs(25);

/// Connections that answer none of this many consecutive pings (i.e. send
/// nothing at all, not even a pong) are considered dead and closed.
const MAX_UNANSWERED_PINGS: u32 = 3;

/// Minimum number of operations kept in history, even when over the byte cap.
const MIN_HISTORY_OPS: usize = 64;

/// Tunable limits for a single document.
#[derive(Clone, Copy, Debug)]
pub struct Limits {
    /// Maximum length of the document, in Unicode code points.
    pub max_doc_chars: usize,
    /// Maximum number of operations kept in memory for catching up clients.
    pub max_history_ops: usize,
    /// Approximate cap on the memory used by the operation history, in bytes.
    pub max_history_bytes: usize,
}

impl Default for Limits {
    fn default() -> Self {
        Self {
            max_doc_chars: 1 << 20,
            max_history_ops: 1000,
            max_history_bytes: 16 << 20,
        }
    }
}

/// The main object representing a collaborative session.
pub struct Rustpad {
    /// State modified by critical sections of the code.
    state: RwLock<State>,
    /// Incremented to obtain unique user IDs.
    count: AtomicU64,
    /// Used to notify clients of new text operations.
    notify: Notify,
    /// Used to inform all clients of metadata updates.
    update: broadcast::Sender<ServerMsg>,
    /// Set to true when the document is destroyed.
    killed: AtomicBool,
    /// Number of currently open WebSocket connections.
    connections: AtomicUsize,
    /// Incremented on every change that should be persisted (text or language).
    version: AtomicU64,
    /// Last time a client connected, disconnected or edited the document.
    last_activity: Mutex<Instant>,
    /// Size limits for this document.
    limits: Limits,
}

/// Shared state involving multiple users, protected by a lock.
#[derive(Default)]
struct State {
    /// Revision number of the first operation stored in `operations`. Older
    /// operations have been compacted away; clients behind this point are
    /// resynchronized with a full snapshot.
    base_revision: usize,
    operations: VecDeque<UserOperation>,
    /// Approximate memory used by `operations`, in bytes.
    history_bytes: usize,
    text: String,
    language: Option<String>,
    users: HashMap<u64, UserInfo>,
    cursors: HashMap<u64, CursorData>,
}

impl State {
    fn revision(&self) -> usize {
        self.base_revision + self.operations.len()
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct UserOperation {
    id: u64,
    operation: OperationSeq,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct UserInfo {
    name: String,
    hue: u32,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct CursorData {
    cursors: Vec<u32>,
    selections: Vec<(u32, u32)>,
}

/// A message received from the client over WebSocket.
#[derive(Clone, Debug, Serialize, Deserialize)]
enum ClientMsg {
    /// Represents a sequence of local edits from the user.
    Edit {
        revision: usize,
        operation: OperationSeq,
        /// Only apply this edit if the document has never been edited. Used by
        /// clients to restore their copy after the server lost a document.
        #[serde(default)]
        restore: bool,
    },
    /// Sets the language of the editor.
    SetLanguage(String),
    /// Sets the user's current information.
    ClientInfo(UserInfo),
    /// Sets the user's cursor and selection positions.
    CursorData(CursorData),
}

/// Why an edit from a client was not applied.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
enum RejectReason {
    /// The resulting document would exceed the maximum size.
    TooLarge { max: usize },
    /// A restore edit was sent, but the document already has content.
    NotEmpty,
    /// The edit could not be applied to the current document.
    Invalid(String),
}

/// A message sent to the client over WebSocket.
#[derive(Clone, Debug, Serialize, Deserialize)]
enum ServerMsg {
    /// Informs the client of their unique socket ID.
    Identity(u64),
    /// Informs the client of the server's limits.
    Config { max_doc_chars: usize },
    /// The full current text of the document. Sent on connect, and whenever a
    /// client must resynchronize. Later `History` messages start at `revision`.
    Snapshot { revision: usize, text: String },
    /// Broadcasts text operations to all clients.
    History {
        start: usize,
        operations: Vec<UserOperation>,
    },
    /// The client's outstanding edit was dropped. A `Snapshot` follows.
    Reject(RejectReason),
    /// Broadcasts the current language, last writer wins.
    Language(String),
    /// Broadcasts a user's information, or `None` on disconnect.
    UserInfo { id: u64, info: Option<UserInfo> },
    /// Broadcasts a user's cursor position.
    UserCursor { id: u64, data: CursorData },
}

impl From<ServerMsg> for Message {
    fn from(msg: ServerMsg) -> Self {
        let serialized = serde_json::to_string(&msg).expect("failed serialize");
        Message::text(serialized)
    }
}

impl Default for Rustpad {
    fn default() -> Self {
        Self::new(Limits::default())
    }
}

/// Rough memory footprint of an operation, used to cap history size.
fn op_weight(operation: &OperationSeq) -> usize {
    operation
        .ops()
        .iter()
        .map(|op| match op {
            Operation::Insert(s) => s.len() + 16,
            _ => 16,
        })
        .sum()
}

impl Rustpad {
    /// Create an empty document with the given limits.
    pub fn new(limits: Limits) -> Self {
        let (tx, _) = broadcast::channel(256);
        Self {
            state: Default::default(),
            count: Default::default(),
            notify: Default::default(),
            update: tx,
            killed: AtomicBool::new(false),
            connections: AtomicUsize::new(0),
            version: AtomicU64::new(0),
            last_activity: Mutex::new(Instant::now()),
            limits,
        }
    }

    /// Create a document from persisted contents.
    pub fn from_persisted(document: PersistedDocument, limits: Limits) -> Self {
        let rustpad = Self::new(limits);
        {
            let mut state = rustpad.state.write();
            state.text = document.text;
            state.language = document.language;
            // Revision 0 means "never edited"; a loaded document has history.
            state.base_revision = 1;
        }
        rustpad
    }

    /// Handle a connection from a WebSocket.
    pub async fn on_connection(&self, socket: WebSocket) {
        let id = self.count.fetch_add(1, Ordering::Relaxed);
        self.connections.fetch_add(1, Ordering::SeqCst);
        self.touch();
        info!("connection! id = {}", id);
        if let Err(e) = self.handle_connection(id, socket).await {
            warn!("connection terminated early: {}", e);
        }
        info!("disconnection, id = {}", id);
        {
            let mut state = self.state.write();
            state.users.remove(&id);
            state.cursors.remove(&id);
        }
        self.update
            .send(ServerMsg::UserInfo { id, info: None })
            .ok();
        self.touch();
        self.connections.fetch_sub(1, Ordering::SeqCst);
    }

    /// Returns a snapshot of the latest text.
    pub fn text(&self) -> String {
        let state = self.state.read();
        state.text.clone()
    }

    /// Returns a snapshot of the current document for persistence.
    pub fn snapshot(&self) -> PersistedDocument {
        let state = self.state.read();
        PersistedDocument {
            text: state.text.clone(),
            language: state.language.clone(),
        }
    }

    /// Returns the current revision.
    pub fn revision(&self) -> usize {
        self.state.read().revision()
    }

    /// Returns a counter that increases whenever the document needs persisting.
    pub fn version(&self) -> u64 {
        self.version.load(Ordering::SeqCst)
    }

    /// Returns the number of currently open connections.
    pub fn connections(&self) -> usize {
        self.connections.load(Ordering::SeqCst)
    }

    /// Returns how long it has been since the document was last used.
    pub fn idle_time(&self) -> Duration {
        self.last_activity.lock().elapsed()
    }

    fn touch(&self) {
        *self.last_activity.lock() = Instant::now();
    }

    /// Kill this object immediately, dropping all current connections.
    pub fn kill(&self) {
        self.killed.store(true, Ordering::Relaxed);
        self.notify.notify_waiters();
    }

    /// Returns if this Rustpad object has been killed.
    pub fn killed(&self) -> bool {
        self.killed.load(Ordering::Relaxed)
    }

    async fn handle_connection(&self, id: u64, mut socket: WebSocket) -> Result<()> {
        let mut update_rx = self.update.subscribe();

        let mut revision: usize = self.send_initial(id, &mut socket).await?;

        let mut heartbeat = time::interval_at(Instant::now() + PING_INTERVAL, PING_INTERVAL);
        heartbeat.set_missed_tick_behavior(MissedTickBehavior::Delay);
        let mut unanswered_pings = 0;

        loop {
            // In order to avoid the "lost wakeup" problem, we first request a
            // notification, **then** check the current state for new revisions.
            // This is the same approach that `tokio::sync::watch` takes.
            let notified = self.notify.notified();
            if self.killed() {
                break;
            }
            if self.revision() > revision {
                revision = self.send_history(revision, &mut socket).await?
            }

            tokio::select! {
                _ = notified => {}
                update = update_rx.recv() => {
                    match update {
                        Ok(msg) => socket.send(msg.into()).await?,
                        Err(RecvError::Lagged(skipped)) => {
                            // A slow client missed some presence updates. Rather
                            // than dropping it, resend the current metadata.
                            warn!("connection {} lagged by {} updates", id, skipped);
                            self.send_metadata(&mut socket).await?;
                        }
                        Err(RecvError::Closed) => break,
                    }
                }
                _ = heartbeat.tick() => {
                    if unanswered_pings >= MAX_UNANSWERED_PINGS {
                        bail!("connection {} timed out", id);
                    }
                    socket.send(Message::ping(Vec::new())).await?;
                    unanswered_pings += 1;
                }
                result = socket.next() => {
                    match result {
                        None => break,
                        Some(message) => {
                            unanswered_pings = 0;
                            if let Some(reason) = self.handle_message(id, message?).await? {
                                warn!("rejected edit from {}: {:?}", id, reason);
                                socket.send(ServerMsg::Reject(reason).into()).await?;
                                revision = self.send_state(&mut socket).await?;
                            }
                        }
                    }
                }
            }
        }

        Ok(())
    }

    async fn send_initial(&self, id: u64, socket: &mut WebSocket) -> Result<usize> {
        socket.send(ServerMsg::Identity(id).into()).await?;
        let config = ServerMsg::Config {
            max_doc_chars: self.limits.max_doc_chars,
        };
        socket.send(config.into()).await?;
        self.send_state(socket).await
    }

    /// Sends the full document state, returning the revision it corresponds to.
    async fn send_state(&self, socket: &mut WebSocket) -> Result<usize> {
        let (revision, snapshot) = {
            let state = self.state.read();
            let revision = state.revision();
            let snapshot = ServerMsg::Snapshot {
                revision,
                text: state.text.clone(),
            };
            (revision, snapshot)
        };
        socket.send(snapshot.into()).await?;
        self.send_metadata(socket).await?;
        Ok(revision)
    }

    /// Sends the language, users and cursors.
    async fn send_metadata(&self, socket: &mut WebSocket) -> Result<()> {
        let mut messages = Vec::new();
        {
            let state = self.state.read();
            if let Some(language) = &state.language {
                messages.push(ServerMsg::Language(language.clone()));
            }
            for (&id, info) in &state.users {
                messages.push(ServerMsg::UserInfo {
                    id,
                    info: Some(info.clone()),
                });
            }
            for (&id, data) in &state.cursors {
                messages.push(ServerMsg::UserCursor {
                    id,
                    data: data.clone(),
                });
            }
        }
        for msg in messages {
            socket.send(msg.into()).await?;
        }
        Ok(())
    }

    async fn send_history(&self, start: usize, socket: &mut WebSocket) -> Result<usize> {
        let operations = {
            let state = self.state.read();
            if start < state.base_revision {
                None // This client fell behind compacted history.
            } else {
                Some(
                    state
                        .operations
                        .range(start - state.base_revision..)
                        .cloned()
                        .collect::<Vec<_>>(),
                )
            }
        };
        let Some(operations) = operations else {
            warn!("client fell behind history, sending snapshot");
            return self.send_state(socket).await;
        };
        let num_ops = operations.len();
        if num_ops > 0 {
            let msg = ServerMsg::History { start, operations };
            socket.send(msg.into()).await?;
        }
        Ok(start + num_ops)
    }

    /// Handles a message, returning a reason if an edit was rejected.
    async fn handle_message(&self, id: u64, message: Message) -> Result<Option<RejectReason>> {
        let msg: ClientMsg = match message.to_str() {
            Ok(text) => serde_json::from_str(text).context("failed to deserialize message")?,
            Err(()) => return Ok(None), // Ignore non-text messages
        };
        match msg {
            ClientMsg::Edit {
                revision,
                operation,
                restore,
            } => {
                if let Err(reason) = self.apply_edit(id, revision, operation, restore) {
                    return Ok(Some(reason));
                }
                self.version.fetch_add(1, Ordering::SeqCst);
                self.touch();
                self.notify.notify_waiters();
            }
            ClientMsg::SetLanguage(language) => {
                self.state.write().language = Some(language.clone());
                self.version.fetch_add(1, Ordering::SeqCst);
                self.update.send(ServerMsg::Language(language)).ok();
            }
            ClientMsg::ClientInfo(info) => {
                self.state.write().users.insert(id, info.clone());
                let msg = ServerMsg::UserInfo {
                    id,
                    info: Some(info),
                };
                self.update.send(msg).ok();
            }
            ClientMsg::CursorData(data) => {
                self.state.write().cursors.insert(id, data.clone());
                let msg = ServerMsg::UserCursor { id, data };
                self.update.send(msg).ok();
            }
        }
        Ok(None)
    }

    fn apply_edit(
        &self,
        id: u64,
        revision: usize,
        mut operation: OperationSeq,
        restore: bool,
    ) -> Result<(), RejectReason> {
        debug!(
            "edit: id = {}, revision = {}, base_len = {}, target_len = {}",
            id,
            revision,
            operation.base_len(),
            operation.target_len()
        );
        let invalid = |e: &dyn std::fmt::Display| RejectReason::Invalid(e.to_string());
        let state = self.state.upgradable_read();
        let current = state.revision();
        if restore && current != 0 {
            return Err(RejectReason::NotEmpty);
        }
        if revision > current {
            return Err(invalid(&format!(
                "got revision {}, but current is {}",
                revision, current
            )));
        }
        if revision < state.base_revision {
            return Err(invalid(&format!(
                "revision {} is older than the retained history",
                revision
            )));
        }
        for history_op in state.operations.range(revision - state.base_revision..) {
            operation = operation
                .transform(&history_op.operation)
                .map_err(|e| invalid(&e))?
                .0;
        }
        let max = self.limits.max_doc_chars;
        // Edits that don't grow the document are always allowed, so that an
        // oversized document (e.g. after lowering the limit) can be trimmed.
        if operation.target_len() > max && operation.target_len() > operation.base_len() {
            return Err(RejectReason::TooLarge { max });
        }
        let new_text = operation.apply(&state.text).map_err(|e| invalid(&e))?;
        let mut state = RwLockUpgradableReadGuard::upgrade(state);
        for (_, data) in state.cursors.iter_mut() {
            for cursor in data.cursors.iter_mut() {
                *cursor = transform_index(&operation, *cursor);
            }
            for (start, end) in data.selections.iter_mut() {
                *start = transform_index(&operation, *start);
                *end = transform_index(&operation, *end);
            }
        }
        state.history_bytes += op_weight(&operation);
        state.operations.push_back(UserOperation { id, operation });
        state.text = new_text;
        self.compact(&mut state);
        Ok(())
    }

    /// Drops the oldest operations once history exceeds its limits.
    fn compact(&self, state: &mut State) {
        let limits = &self.limits;
        while state.operations.len() > limits.max_history_ops
            || (state.history_bytes > limits.max_history_bytes
                && state.operations.len() > MIN_HISTORY_OPS)
        {
            let Some(op) = state.operations.pop_front() else {
                break;
            };
            state.history_bytes = state.history_bytes.saturating_sub(op_weight(&op.operation));
            state.base_revision += 1;
        }
    }
}
