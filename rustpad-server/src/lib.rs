//! Server backend for the Rustpad collaborative text editor.

#![forbid(unsafe_code)]
#![warn(missing_docs)]

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use dashmap::DashMap;
use log::{error, info, warn};
use rand::Rng;
use serde::Serialize;
use tokio::time;
use warp::{filters::BoxedFilter, http::StatusCode, ws::Ws, Filter, Rejection, Reply};

use crate::database::Database;
pub use crate::rustpad::{Limits, Rustpad};

pub mod database;
mod ot;
mod rustpad;

/// An entry stored in the global server map.
///
/// Each entry corresponds to a single document. This is garbage collected by a
/// background task once it has no connections and has been idle for the
/// configured expiry, to avoid server memory usage growing without bound.
struct Document {
    rustpad: Arc<Rustpad>,
}

impl Document {
    fn new(rustpad: Arc<Rustpad>) -> Self {
        Self { rustpad }
    }
}

impl Drop for Document {
    fn drop(&mut self) {
        self.rustpad.kill();
    }
}

#[allow(dead_code)]
#[derive(Debug)]
struct CustomReject(anyhow::Error);

impl warp::reject::Reject for CustomReject {}

/// The shared state of the server, accessible from within request handlers.
#[derive(Clone)]
struct ServerState {
    /// Concurrent map storing in-memory documents.
    documents: Arc<DashMap<String, Document>>,
    /// Connection to the database pool, if persistence is enabled.
    database: Option<Database>,
    /// Size limits applied to each document.
    limits: Limits,
    /// Maximum number of documents held in memory at once.
    max_documents: usize,
}

/// Statistics about the server, returned from an API endpoint.
#[derive(Serialize)]
struct Stats {
    /// System time when the server started, in seconds since Unix epoch.
    start_time: u64,
    /// Number of documents currently tracked by the server.
    num_documents: usize,
    /// Number of documents persisted in the database.
    database_size: usize,
}

/// Server configuration.
#[derive(Clone, Debug)]
pub struct ServerConfig {
    /// Number of days to clean up documents after inactivity.
    pub expiry_days: u32,
    /// Database object, for persistence if desired.
    pub database: Option<Database>,
    /// Size limits applied to each document.
    pub limits: Limits,
    /// Maximum number of documents held in memory at once.
    pub max_documents: usize,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            expiry_days: 1,
            database: None,
            limits: Limits::default(),
            max_documents: 10_000,
        }
    }
}

/// A handle for operating on a running server, e.g. to shut it down cleanly.
#[derive(Clone)]
pub struct ServerHandle {
    state: ServerState,
}

impl ServerHandle {
    /// Disconnects all clients and persists every changed document.
    pub async fn shutdown(&self) {
        let documents: Vec<(String, Arc<Rustpad>)> = self
            .state
            .documents
            .iter()
            .map(|entry| (entry.key().clone(), Arc::clone(&entry.rustpad)))
            .collect();
        info!("shutting down, flushing {} documents", documents.len());
        for (id, rustpad) in documents {
            rustpad.kill();
            if let Some(db) = &self.state.database {
                if rustpad.version() > 0 {
                    if let Err(e) = db.store(&id, &rustpad.snapshot()).await {
                        error!("when persisting document {} on shutdown: {}", id, e);
                    }
                }
            }
        }
    }
}

/// A combined filter handling all server routes.
pub fn server(config: ServerConfig) -> BoxedFilter<(impl Reply,)> {
    server_with_handle(config).0
}

/// Like [`server`], but also returns a handle for clean shutdown.
pub fn server_with_handle(config: ServerConfig) -> (BoxedFilter<(impl Reply,)>, ServerHandle) {
    let state = ServerState {
        documents: Default::default(),
        database: config.database,
        limits: config.limits,
        max_documents: config.max_documents,
    };
    tokio::spawn(cleaner(state.clone(), config.expiry_days));
    let handle = ServerHandle {
        state: state.clone(),
    };
    let filter = warp::path("api")
        .and(backend(state))
        .or(frontend())
        .boxed();
    (filter, handle)
}

/// Returns whether a document ID is acceptable: short, printable ASCII, and
/// free of URL delimiters.
fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 256
        && id
            .bytes()
            .all(|b| b.is_ascii_graphic() && !matches!(b, b'/' | b'?' | b'#' | b'\\'))
}

/// Construct routes for static files from React.
fn frontend() -> BoxedFilter<(impl Reply,)> {
    warp::fs::dir("dist").boxed()
}

/// Construct backend routes, including WebSocket handlers.
fn backend(state: ServerState) -> BoxedFilter<(impl Reply,)> {
    let state_filter = warp::any().map(move || state.clone());

    let socket = warp::path!("socket" / String)
        .and(warp::ws())
        .and(state_filter.clone())
        .and_then(socket_handler);

    let text = warp::path!("text" / String)
        .and(state_filter.clone())
        .and_then(text_handler);

    let start_time = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .expect("SystemTime returned before UNIX_EPOCH")
        .as_secs();
    let stats = warp::path!("stats")
        .and(warp::any().map(move || start_time))
        .and(state_filter)
        .and_then(stats_handler);

    socket.or(text).or(stats).boxed()
}

/// Handler for the `/api/socket/{id}` endpoint.
async fn socket_handler(
    id: String,
    ws: Ws,
    state: ServerState,
) -> Result<Box<dyn Reply>, Rejection> {
    use dashmap::mapref::entry::Entry;

    if !valid_id(&id) {
        return Ok(Box::new(StatusCode::BAD_REQUEST));
    }

    let existing = state
        .documents
        .get(&id)
        .map(|doc| Arc::clone(&doc.rustpad));
    let rustpad = match existing {
        Some(rustpad) => rustpad,
        None => {
            if state.documents.len() >= state.max_documents {
                warn!("refusing to create document {}: too many documents", id);
                return Ok(Box::new(StatusCode::SERVICE_UNAVAILABLE));
            }
            // Load from the database *before* taking the map entry, so that no
            // lock is held across an await point.
            let loaded = match &state.database {
                Some(db) => db.load(&id).await.ok(),
                None => None,
            };
            match state.documents.entry(id.clone()) {
                // Another connection created the document while we were loading.
                Entry::Occupied(e) => Arc::clone(&e.get().rustpad),
                Entry::Vacant(e) => {
                    let rustpad = Arc::new(match loaded {
                        Some(doc) => Rustpad::from_persisted(doc, state.limits),
                        None => Rustpad::new(state.limits),
                    });
                    if let Some(db) = &state.database {
                        tokio::spawn(persister(id, Arc::clone(&rustpad), db.clone()));
                    }
                    e.insert(Document::new(Arc::clone(&rustpad)));
                    rustpad
                }
            }
        }
    };

    // Allow the largest permitted document as a single JSON message, with
    // room for escaping.
    let max_message = (state.limits.max_doc_chars * 6 + (64 << 10)).max(1 << 20);
    let ws = ws.max_message_size(max_message).max_frame_size(max_message);
    Ok(Box::new(ws.on_upgrade(|socket| async move {
        rustpad.on_connection(socket).await
    })))
}

/// Handler for the `/api/text/{id}` endpoint.
async fn text_handler(id: String, state: ServerState) -> Result<Box<dyn Reply>, Rejection> {
    if !valid_id(&id) {
        return Ok(Box::new(StatusCode::BAD_REQUEST));
    }
    let existing = state
        .documents
        .get(&id)
        .map(|doc| Arc::clone(&doc.rustpad));
    Ok(Box::new(match existing {
        Some(rustpad) => rustpad.text(),
        None => {
            if let Some(db) = &state.database {
                db.load(&id)
                    .await
                    .map(|document| document.text)
                    .unwrap_or_default()
            } else {
                String::new()
            }
        }
    }))
}

/// Handler for the `/api/stats` endpoint.
async fn stats_handler(start_time: u64, state: ServerState) -> Result<impl Reply, Rejection> {
    let num_documents = state.documents.len();
    let database_size = match state.database {
        None => 0,
        Some(db) => match db.count().await {
            Ok(size) => size,
            Err(e) => return Err(warp::reject::custom(CustomReject(e))),
        },
    };
    Ok(warp::reply::json(&Stats {
        start_time,
        num_documents,
        database_size,
    }))
}

const HOUR: Duration = Duration::from_secs(3600);

/// Reclaims memory for documents that have no connections and have been idle
/// for longer than the expiry period.
async fn cleaner(state: ServerState, expiry_days: u32) {
    let expiry = HOUR * 24 * expiry_days;
    loop {
        time::sleep(HOUR).await;
        let mut keys = Vec::new();
        for entry in &*state.documents {
            let rustpad = &entry.rustpad;
            if rustpad.connections() == 0 && rustpad.idle_time() > expiry {
                keys.push(entry.key().clone());
            }
        }
        if !keys.is_empty() {
            info!("cleaner removing keys: {:?}", keys);
        }
        for key in keys {
            // Re-check under the entry lock in case someone just connected.
            state.documents.remove_if(&key, |_, doc| {
                doc.rustpad.connections() == 0 && doc.rustpad.idle_time() > expiry
            });
        }
    }
}

const PERSIST_INTERVAL: Duration = Duration::from_secs(3);
const PERSIST_INTERVAL_JITTER: Duration = Duration::from_secs(1);

/// Persists changed documents after a fixed time interval.
async fn persister(id: String, rustpad: Arc<Rustpad>, db: Database) {
    let mut last_version = 0;
    while !rustpad.killed() {
        let interval = PERSIST_INTERVAL
            + rand::thread_rng().gen_range(Duration::ZERO..=PERSIST_INTERVAL_JITTER);
        time::sleep(interval).await;
        let version = rustpad.version();
        if version > last_version {
            log::debug!("persisting version {} for id = {}", version, id);
            if let Err(e) = db.store(&id, &rustpad.snapshot()).await {
                error!("when persisting document {}: {}", id, e);
            } else {
                last_version = version;
            }
        }
    }
}
