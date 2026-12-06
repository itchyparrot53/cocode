//! Server backend for the CoCode collaborative text editor.

#![forbid(unsafe_code)]
#![warn(missing_docs)]

use std::sync::Arc;
use std::time::{Duration, SystemTime};

use dashmap::DashMap;
use log::{error, info, warn};
use serde::Serialize;
use tokio::time;
use warp::{filters::BoxedFilter, http::StatusCode, ws::Ws, Filter, Rejection, Reply};

use crate::database::Database;
pub use crate::pad::{Limits, Pad, PasswordCheck};

mod auth;
pub mod database;
mod ot;
mod pad;

/// An entry stored in the global server map.
///
/// Each entry corresponds to a single document. This is garbage collected by a
/// background task once it has no connections and has been idle for the
/// configured expiry, to avoid server memory usage growing without bound.
struct Document {
    pad: Arc<Pad>,
}

impl Document {
    fn new(pad: Arc<Pad>) -> Self {
        Self { pad }
    }
}

impl Drop for Document {
    fn drop(&mut self) {
        self.pad.kill();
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
    /// Days a saved document is kept without edits; 0 keeps it forever.
    pub retention_days: u32,
}

impl Default for ServerConfig {
    fn default() -> Self {
        Self {
            expiry_days: 1,
            database: None,
            limits: Limits::default(),
            max_documents: 10_000,
            retention_days: 0,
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
        let documents: Vec<(String, Arc<Pad>)> = self
            .state
            .documents
            .iter()
            .map(|entry| (entry.key().clone(), Arc::clone(&entry.pad)))
            .collect();
        info!("shutting down, flushing {} documents", documents.len());
        for (id, pad) in documents {
            pad.kill();
            if let Some(db) = &self.state.database {
                if pad.version() > 0 {
                    if let Err(e) = db.store(&id, &pad.snapshot()).await {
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
        limits: Limits {
            expiry_days: config.expiry_days,
            retention_days: config.retention_days,
            ..config.limits
        },
        max_documents: config.max_documents,
    };
    tokio::spawn(cleaner(
        state.clone(),
        config.expiry_days,
        config.retention_days,
    ));
    let handle = ServerHandle {
        state: state.clone(),
    };
    let filter = warp::path("api")
        .and(backend(state))
        .or(frontend())
        .with(warp::reply::with::headers(security_headers()))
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
    // Built assets have content hashes in their names, so they never change.
    let assets =
        warp::path("assets")
            .and(warp::fs::dir("dist/assets"))
            .with(warp::reply::with::header(
                "cache-control",
                "public, max-age=31536000, immutable",
            ));
    // Everything else (index.html, favicon, previews) revalidates each load.
    let pages = warp::fs::dir("dist").with(warp::reply::with::header("cache-control", "no-cache"));
    assets.or(pages).boxed()
}

/// Headers that harden every response. The CSP allows only this origin, plus
/// WebAssembly compilation and inline styles (used by the UI and editor).
fn security_headers() -> warp::http::HeaderMap {
    let mut headers = warp::http::HeaderMap::new();
    let mut set = |name: &'static str, value: &'static str| {
        headers.insert(name, warp::http::HeaderValue::from_static(value));
    };
    set(
        "content-security-policy",
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; \
         style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; \
         font-src 'self' data:; connect-src 'self' ws: wss:; \
         worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; \
         form-action 'self'; object-src 'none'",
    );
    set("x-content-type-options", "nosniff");
    set("x-frame-options", "SAMEORIGIN");
    set("referrer-policy", "strict-origin-when-cross-origin");
    set(
        "permissions-policy",
        "camera=(), microphone=(), geolocation=()",
    );
    headers
}

/// Construct backend routes, including WebSocket handlers.
fn backend(state: ServerState) -> BoxedFilter<(impl Reply,)> {
    let state_filter = warp::any().map(move || state.clone());

    let socket = warp::path!("socket" / String)
        .and(warp::ws())
        .and(state_filter.clone())
        .and_then(socket_handler);

    let text = warp::path!("text" / String)
        .and(warp::header::optional::<String>("x-cocode-password"))
        .and(state_filter.clone())
        .and_then(text_handler);

    let start_time = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .expect("SystemTime returned before UNIX_EPOCH")
        .as_secs();
    let stats = warp::path!("stats")
        .and(warp::any().map(move || start_time))
        .and(state_filter.clone())
        .and_then(stats_handler);

    let health = warp::path!("health")
        .and(state_filter)
        .and_then(health_handler);

    socket.or(text).or(stats).or(health).boxed()
}

/// Returns the pad for `id`, loading it from the database or creating it if
/// it isn't in memory yet.
async fn get_or_create(state: &ServerState, id: &str) -> Result<Arc<Pad>, StatusCode> {
    use dashmap::mapref::entry::Entry;

    if let Some(doc) = state.documents.get(id) {
        return Ok(Arc::clone(&doc.pad));
    }
    if state.documents.len() >= state.max_documents {
        warn!("refusing to create document {}: too many documents", id);
        return Err(StatusCode::SERVICE_UNAVAILABLE);
    }
    // Load from the database *before* taking the map entry, so that no lock is
    // held across an await point.
    let (loaded, password_hash) = match &state.database {
        Some(db) => {
            let hash = match db.password_hash(id).await {
                Ok(hash) => hash,
                Err(e) => {
                    // Never open a pad whose lock state is unknown.
                    error!("loading password for {}: {}", id, e);
                    return Err(StatusCode::SERVICE_UNAVAILABLE);
                }
            };
            (db.load(id).await.ok(), hash)
        }
        None => (None, None),
    };
    Ok(match state.documents.entry(id.to_string()) {
        // Another connection created the document while we were loading.
        Entry::Occupied(e) => Arc::clone(&e.get().pad),
        Entry::Vacant(e) => {
            let mut pad = match loaded {
                Some(doc) => Pad::from_persisted(doc, state.limits),
                None => Pad::new(state.limits),
            };
            if let Some(db) = &state.database {
                pad = pad.with_passwords(db.clone(), id.to_string(), password_hash);
            }
            let pad = Arc::new(pad);
            if let Some(db) = &state.database {
                tokio::spawn(persister(id.to_string(), Arc::clone(&pad), db.clone()));
            }
            e.insert(Document::new(Arc::clone(&pad)));
            pad
        }
    })
}

/// Handler for the `/api/socket/{id}` endpoint.
async fn socket_handler(
    id: String,
    ws: Ws,
    state: ServerState,
) -> Result<Box<dyn Reply>, Rejection> {
    if !valid_id(&id) {
        return Ok(Box::new(StatusCode::BAD_REQUEST));
    }
    let pad = match get_or_create(&state, &id).await {
        Ok(pad) => pad,
        Err(status) => return Ok(Box::new(status)),
    };

    // Allow the largest permitted document as a single JSON message, with
    // room for escaping.
    let max_message = (state.limits.max_doc_chars * 6 + (64 << 10)).max(1 << 20);
    let ws = ws.max_message_size(max_message).max_frame_size(max_message);
    Ok(Box::new(ws.on_upgrade(|socket| async move {
        pad.on_connection(socket).await
    })))
}

/// Handler for the `/api/text/{id}` endpoint. Locked pads need the password
/// in the `X-CoCode-Password` header.
async fn text_handler(
    id: String,
    password: Option<String>,
    state: ServerState,
) -> Result<Box<dyn Reply>, Rejection> {
    if !valid_id(&id) {
        return Ok(Box::new(StatusCode::BAD_REQUEST));
    }
    let mut pad = state.documents.get(&id).map(|doc| Arc::clone(&doc.pad));
    if pad.is_none() {
        if let Some(db) = &state.database {
            match db.password_hash(&id).await {
                // Load locked pads so attempts go through their rate limiter.
                Ok(Some(_)) => match get_or_create(&state, &id).await {
                    Ok(loaded) => pad = Some(loaded),
                    Err(status) => return Ok(Box::new(status)),
                },
                Ok(None) => {}
                Err(_) => return Ok(Box::new(StatusCode::SERVICE_UNAVAILABLE)),
            }
        }
    }
    let Some(pad) = pad else {
        let text = match &state.database {
            Some(db) => db
                .load(&id)
                .await
                .map(|document| document.text)
                .unwrap_or_default(),
            None => String::new(),
        };
        return Ok(Box::new(text));
    };
    if pad.locked() {
        let check = match &password {
            Some(password) => pad.check_password(password).await,
            None => PasswordCheck::Wrong,
        };
        match check {
            PasswordCheck::Ok => {}
            PasswordCheck::Wrong => {
                return Ok(Box::new(warp::reply::with_status(
                    "This pad is password protected.",
                    StatusCode::UNAUTHORIZED,
                )))
            }
            PasswordCheck::TooManyAttempts => {
                return Ok(Box::new(warp::reply::with_status(
                    "Too many attempts. Try again in a minute.",
                    StatusCode::TOO_MANY_REQUESTS,
                )))
            }
        }
    }
    Ok(Box::new(pad.text()))
}

/// Handler for the `/api/health` endpoint, for load balancers and orchestrators.
/// Returns 503 if the database stops answering.
async fn health_handler(state: ServerState) -> Result<impl Reply, Rejection> {
    let database = match &state.database {
        None => "disabled",
        Some(db) => match db.ping().await {
            Ok(()) => "ok",
            Err(e) => {
                error!("health check: database unavailable: {}", e);
                "unavailable"
            }
        },
    };
    let status = if database == "unavailable" {
        StatusCode::SERVICE_UNAVAILABLE
    } else {
        StatusCode::OK
    };
    let body = serde_json::json!({
        "status": if status == StatusCode::OK { "ok" } else { "degraded" },
        "version": env!("CARGO_PKG_VERSION"),
        "database": database,
        "documents": state.documents.len(),
    });
    Ok(warp::reply::with_status(warp::reply::json(&body), status))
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
/// for longer than the expiry period, and deletes saved documents past the
/// retention period.
async fn cleaner(state: ServerState, expiry_days: u32, retention_days: u32) {
    let expiry = HOUR * 24 * expiry_days;
    loop {
        time::sleep(HOUR).await;
        let mut keys = Vec::new();
        for entry in &*state.documents {
            let pad = &entry.pad;
            if pad.connections() == 0 && pad.idle_time() > expiry {
                keys.push(entry.key().clone());
            }
        }
        if !keys.is_empty() {
            info!("cleaner removing keys: {:?}", keys);
        }
        for key in keys {
            // Re-check under the entry lock in case someone just connected.
            state.documents.remove_if(&key, |_, doc| {
                doc.pad.connections() == 0 && doc.pad.idle_time() > expiry
            });
        }
        if let (Some(db), true) = (&state.database, retention_days > 0) {
            apply_retention(&state, db, retention_days).await;
        }
    }
}

/// Deletes saved documents unchanged for `days`, sparing any in memory.
async fn apply_retention(state: &ServerState, db: &Database, days: u32) {
    let open: Vec<String> = state.documents.iter().map(|e| e.key().clone()).collect();
    if let Err(e) = db.touch(&open).await {
        error!("retention: could not mark open documents: {}", e);
        return;
    }
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    match db
        .delete_unchanged_since(now - i64::from(days) * 86_400)
        .await
    {
        Ok(0) => {}
        Ok(n) => info!(
            "retention: deleted {} documents unchanged for {} days",
            n, days
        ),
        Err(e) => error!("retention: could not delete old documents: {}", e),
    }
}

const PERSIST_INTERVAL: Duration = Duration::from_secs(3);
const PERSIST_INTERVAL_JITTER: Duration = Duration::from_secs(1);

/// Persists changed documents after a fixed time interval.
async fn persister(id: String, pad: Arc<Pad>, db: Database) {
    let mut last_version = 0;
    while !pad.killed() {
        let jitter = rand::random_range(0..=PERSIST_INTERVAL_JITTER.as_millis() as u64);
        let interval = PERSIST_INTERVAL + Duration::from_millis(jitter);
        time::sleep(interval).await;
        let version = pad.version();
        if version > last_version {
            log::debug!("persisting version {} for id = {}", version, id);
            if let Err(e) = db.store(&id, &pad.snapshot()).await {
                error!("when persisting document {}: {}", id, e);
            } else {
                last_version = version;
            }
        }
    }
}
