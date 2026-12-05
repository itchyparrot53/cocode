use cocode_server::{database::Database, server_with_handle, Limits, ServerConfig};
use log::info;

/// Reads an environment variable, falling back to a default when unset.
fn env_or<T: std::str::FromStr>(name: &str, default: T) -> T {
    match std::env::var(name) {
        Ok(value) => value
            .parse()
            .unwrap_or_else(|_| panic!("Unable to parse {}", name)),
        Err(_) => default,
    }
}

/// Resolves when the process receives Ctrl-C or SIGTERM (e.g. `docker stop`).
async fn shutdown_signal() {
    let ctrl_c = async {
        tokio::signal::ctrl_c()
            .await
            .expect("failed to install Ctrl-C handler");
    };
    #[cfg(unix)]
    let terminate = async {
        tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
            .expect("failed to install SIGTERM handler")
            .recv()
            .await;
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {}
        _ = terminate => {}
    }
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    pretty_env_logger::init();

    let port: u16 = env_or("PORT", 3030);
    let defaults = Limits::default();

    let config = ServerConfig {
        expiry_days: env_or("EXPIRY_DAYS", 1),
        database: match std::env::var("SQLITE_URI") {
            Ok(uri) => Some(
                Database::new(&uri)
                    .await
                    .expect("Unable to connect to SQLITE_URI"),
            ),
            Err(_) => None,
        },
        limits: Limits {
            max_doc_chars: env_or("MAX_DOC_CHARS", defaults.max_doc_chars),
            ..defaults
        },
        max_documents: env_or("MAX_DOCUMENTS", ServerConfig::default().max_documents),
        retention_days: env_or("RETENTION_DAYS", 0),
    };

    let (filter, handle) = server_with_handle(config);
    // Coco says hello.
    eprintln!(
        "{}\n  CoCode is listening on port {}\n",
        include_str!("banner.txt"),
        port
    );
    info!("listening on port {}", port);
    tokio::select! {
        _ = warp::serve(filter).run(([0, 0, 0, 0], port)) => {}
        _ = shutdown_signal() => {
            handle.shutdown().await;
        }
    }
}
