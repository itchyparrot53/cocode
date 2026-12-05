//! Tests for recovering from restarts, oversized documents and other failures.

use std::time::Duration;

use anyhow::Result;
use cocode_server::{
    database::{Database, PersistedDocument},
    server, server_with_handle, Limits, ServerConfig,
};
use common::*;
use operational_transform::OperationSeq;
use serde_json::json;
use tempfile::NamedTempFile;
use tokio::time;

pub mod common;

fn temp_sqlite_uri() -> Result<String> {
    Ok(format!(
        "sqlite://{}",
        NamedTempFile::new()?
            .into_temp_path()
            .as_os_str()
            .to_str()
            .expect("failed to get name of tempfile as &str")
    ))
}

/// An edit inserting `text` at the end of a document of length `position`.
fn insert_at(revision: u64, position: u64, text: &str) -> serde_json::Value {
    let mut operation = OperationSeq::default();
    operation.retain(position);
    operation.insert(text);
    json!({ "Edit": { "revision": revision, "operation": operation } })
}

#[tokio::test]
async fn test_restore_only_into_empty_document() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig::default());

    let mut alice = connect(&filter, "restore").await?;
    assert_eq!(alice.recv_handshake().await?, (0, 0, String::new()));
    let mut bob = connect(&filter, "restore").await?;
    assert_eq!(bob.recv_handshake().await?, (1, 0, String::new()));

    // Both clients try to restore their copy after a server restart.
    let restore =
        |text: &str| json!({ "Edit": { "revision": 0, "operation": [text], "restore": true } });
    alice.send(&restore("alice's copy")).await;
    alice.recv().await?; // ack
    expect_text(&filter, "restore", "alice's copy").await;

    bob.send(&restore("bob's copy")).await;
    let mut msg = bob.recv().await?;
    if msg.get("History").is_some() {
        msg = bob.recv().await?; // Alice's restore may be broadcast first.
    }
    assert_eq!(msg, json!({ "Reject": "NotEmpty" }));
    assert_eq!(bob.recv_snapshot().await?, (1, "alice's copy".into()));
    expect_text(&filter, "restore", "alice's copy").await;
    Ok(())
}

#[tokio::test]
async fn test_persisted_document_is_not_restorable() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let database = Database::new(&temp_sqlite_uri()?).await?;
    let saved = PersistedDocument {
        text: "saved".into(),
        language: Some("rust".into()),
    };
    database.store("saved", &saved).await?;
    let filter = server(ServerConfig {
        database: Some(database),
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "saved").await?;
    // A loaded document is never at revision 0, so clients won't restore over it.
    assert_eq!(client.recv_handshake().await?, (0, 1, "saved".into()));
    assert_eq!(client.recv().await?, json!({ "Language": "rust" }));

    let msg = json!({ "Edit": { "revision": 0, "operation": ["x"], "restore": true } });
    client.send(&msg).await;
    assert_eq!(client.recv().await?, json!({ "Reject": "NotEmpty" }));
    assert_eq!(client.recv_snapshot().await?, (1, "saved".into()));
    Ok(())
}

#[tokio::test]
async fn test_history_compaction() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig {
        limits: Limits {
            max_history_ops: 10,
            ..Limits::default()
        },
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "compact").await?;
    client.recv_handshake().await?;
    for i in 0..30 {
        client.send(&insert_at(i, i, "a")).await;
        client.recv().await?;
    }
    expect_text(&filter, "compact", &"a".repeat(30)).await;

    // New clients get a snapshot rather than replaying history.
    let mut client2 = connect(&filter, "compact").await?;
    assert_eq!(client2.recv_handshake().await?, (1, 30, "a".repeat(30)));

    // Recent revisions can still be transformed...
    let msg = json!({ "Edit": { "revision": 25, "operation": ["b", 25] } });
    client2.send(&msg).await;
    client2.recv().await?;
    expect_text(&filter, "compact", &format!("b{}", "a".repeat(30))).await;

    // ...but edits based on compacted history are rejected with a resync.
    let msg = json!({ "Edit": { "revision": 5, "operation": ["c", 5] } });
    client2.send(&msg).await;
    let msg = client2.recv().await?;
    assert!(msg["Reject"].get("Invalid").is_some(), "got {}", msg);
    let (revision, text) = client2.recv_snapshot().await?;
    assert_eq!(revision, 31);
    assert_eq!(text, format!("b{}", "a".repeat(30)));
    Ok(())
}

#[tokio::test]
async fn test_shrinking_oversized_document_is_allowed() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig {
        limits: Limits {
            max_doc_chars: 10,
            ..Limits::default()
        },
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "limit").await?;
    client.recv_handshake().await?;
    client.send(&insert_at(0, 0, &"a".repeat(10))).await;
    client.recv().await?;

    // Growing past the limit is rejected.
    client.send(&insert_at(1, 10, "b")).await;
    assert_eq!(
        client.recv().await?,
        json!({ "Reject": { "TooLarge": { "max": 10 } } })
    );
    client.recv_snapshot().await?;

    // Edits that don't grow the document are always allowed.
    let msg = json!({ "Edit": { "revision": 1, "operation": [-1, "b", 9] } });
    client.send(&msg).await;
    client.recv().await?;
    expect_text(&filter, "limit", &format!("b{}", "a".repeat(9))).await;
    Ok(())
}

#[tokio::test]
async fn test_invalid_document_ids() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig::default());

    let long_id = "a".repeat(300);
    assert!(connect(&filter, &long_id).await.is_err());
    let resp = warp::test::request()
        .path(&format!("/api/text/{}", long_id))
        .reply(&filter)
        .await;
    assert_eq!(resp.status(), 400);

    // Typical IDs still work.
    expect_text(&filter, "Ab3-x_y.z~%20", "").await;
    Ok(())
}

#[tokio::test]
async fn test_max_documents() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig {
        max_documents: 1,
        ..ServerConfig::default()
    });

    let mut first = connect(&filter, "first").await?;
    first.recv_handshake().await?;
    assert!(connect(&filter, "second").await.is_err());
    // Existing documents can still be joined.
    let mut again = connect(&filter, "first").await?;
    again.recv_handshake().await?;
    Ok(())
}

#[tokio::test]
async fn test_connected_documents_do_not_expire() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig {
        expiry_days: 1,
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "active").await?;
    client.recv_handshake().await?;
    client.send(&insert_at(0, 0, "still here")).await;
    client.recv().await?;

    time::pause();
    time::advance(Duration::from_secs(3 * 24 * 3600)).await;
    expect_text(&filter, "active", "still here").await;
    Ok(())
}

#[tokio::test]
async fn test_language_change_is_persisted() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let database = Database::new(&temp_sqlite_uri()?).await?;
    let filter = server(ServerConfig {
        database: Some(database.clone()),
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "lang").await?;
    client.recv_handshake().await?;
    client.send(&json!({ "SetLanguage": "python" })).await;
    client.recv().await?;

    time::pause();
    time::advance(Duration::from_secs(5)).await;
    time::resume();
    time::sleep(Duration::from_millis(200)).await;

    let doc = database.load("lang").await?;
    assert_eq!(doc.language.as_deref(), Some("python"));
    Ok(())
}

#[tokio::test]
async fn test_shutdown_flushes_documents() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let database = Database::new(&temp_sqlite_uri()?).await?;
    let (filter, handle) = server_with_handle(ServerConfig {
        database: Some(database.clone()),
        ..ServerConfig::default()
    });

    let mut client = connect(&filter, "flush").await?;
    client.recv_handshake().await?;
    client.send(&insert_at(0, 0, "unsaved")).await;
    client.recv().await?;

    // Shut down well before the periodic persister would have run.
    handle.shutdown().await;
    assert_eq!(database.load("flush").await?.text, "unsaved");
    client.recv_closed().await?;
    Ok(())
}

#[tokio::test]
async fn test_health_and_headers() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let database = Database::new(&temp_sqlite_uri()?).await?;
    let filter = server(ServerConfig {
        database: Some(database),
        ..ServerConfig::default()
    });

    let resp = warp::test::request()
        .path("/api/health")
        .reply(&filter)
        .await;
    assert_eq!(resp.status(), 200);
    let body: serde_json::Value = serde_json::from_slice(resp.body())?;
    assert_eq!(body["status"], "ok");
    assert_eq!(body["database"], "ok");

    // Every response carries the hardening headers.
    let headers = resp.headers();
    assert!(headers["content-security-policy"]
        .to_str()?
        .contains("default-src 'self'"));
    assert_eq!(headers["x-content-type-options"], "nosniff");
    assert_eq!(headers["x-frame-options"], "SAMEORIGIN");
    Ok(())
}
