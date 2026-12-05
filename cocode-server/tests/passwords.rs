//! Tests for password-protected pads.

use std::time::Duration;

use anyhow::Result;
use cocode_server::{database::Database, server, Limits, ServerConfig};
use common::*;
use serde_json::{json, Value};
use tempfile::NamedTempFile;
use warp::{filters::BoxedFilter, Reply};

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

fn config(database: Option<Database>) -> ServerConfig {
    ServerConfig {
        database,
        limits: Limits {
            auth_failure_delay: Duration::ZERO,
            ..Limits::default()
        },
        ..ServerConfig::default()
    }
}

fn set_password(password: Option<&str>) -> Value {
    json!({ "SetPassword": password })
}

fn auth(password: &str) -> Value {
    json!({ "Auth": password })
}

/// Fetches `/api/text/{id}`, returning the status and body.
async fn get_text(
    filter: &BoxedFilter<(impl Reply + 'static,)>,
    id: &str,
    password: Option<&str>,
) -> (u16, String) {
    let mut request = warp::test::request().path(&format!("/api/text/{}", id));
    if let Some(password) = password {
        request = request.header("x-cocode-password", password);
    }
    let resp = request.reply(filter).await;
    (
        resp.status().as_u16(),
        String::from_utf8_lossy(resp.body()).into_owned(),
    )
}

/// Connects to a locked pad, expecting to be asked for the password.
async fn connect_locked(
    filter: &BoxedFilter<(impl Reply + 'static,)>,
    id: &str,
) -> Result<JsonSocket> {
    let mut client = connect(filter, id).await?;
    assert!(client.recv().await?.get("Identity").is_some());
    let config = client.recv().await?;
    assert_eq!(config["Config"]["passwords"], json!(true));
    assert_eq!(client.recv().await?, json!("AuthRequired"));
    Ok(client)
}

#[tokio::test]
async fn test_passwords_need_a_database() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(config(None));

    let mut client = connect(&filter, "nodb").await?;
    assert!(client.recv().await?.get("Identity").is_some());
    assert_eq!(client.recv().await?["Config"]["passwords"], json!(false));
    client.recv_snapshot().await?;

    client.send(&set_password(Some("hunter22"))).await;
    let msg = client.recv().await?;
    assert!(msg.get("PasswordError").is_some(), "got {}", msg);
    Ok(())
}

#[tokio::test]
async fn test_lock_and_unlock() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(config(Some(Database::new(&temp_sqlite_uri()?).await?)));

    let mut alice = connect(&filter, "secret").await?;
    alice.recv_handshake().await?;
    alice
        .send(&json!({ "Edit": { "revision": 0, "operation": ["top secret"] } }))
        .await;
    alice.recv().await?;

    // Too-short passwords are refused.
    alice.send(&set_password(Some("abc"))).await;
    assert!(alice.recv().await?.get("PasswordError").is_some());

    alice.send(&set_password(Some("hunter22"))).await;
    assert_eq!(alice.recv().await?, json!({ "Locked": true }));

    // Newcomers must authenticate; other messages are ignored until then.
    let mut bob = connect_locked(&filter, "secret").await?;
    bob.send(&json!({ "ClientInfo": { "name": "Bob", "hue": 1 } }))
        .await;
    bob.send(&auth("wrong")).await;
    assert_eq!(bob.recv().await?, json!({ "AuthFailed": "WrongPassword" }));
    bob.send(&auth("hunter22")).await;
    assert_eq!(bob.recv_snapshot().await?, (1, "top secret".into()));
    assert_eq!(bob.recv().await?, json!({ "Locked": true }));

    // The text endpoint is protected too.
    assert_eq!(get_text(&filter, "secret", None).await.0, 401);
    assert_eq!(get_text(&filter, "secret", Some("nope")).await.0, 401);
    assert_eq!(
        get_text(&filter, "secret", Some("hunter22")).await,
        (200, "top secret".into())
    );

    // Removing the password tells everyone and opens the pad.
    alice.send(&set_password(None)).await;
    assert_eq!(alice.recv().await?, json!({ "Locked": false }));
    assert_eq!(bob.recv().await?, json!({ "Locked": false }));
    let mut carol = connect(&filter, "secret").await?;
    assert_eq!(carol.recv_handshake().await?.2, "top secret");
    assert_eq!(get_text(&filter, "secret", None).await.0, 200);
    Ok(())
}

#[tokio::test]
async fn test_new_password_asks_others_to_authenticate() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(config(Some(Database::new(&temp_sqlite_uri()?).await?)));

    let mut alice = connect(&filter, "kick").await?;
    alice.recv_handshake().await?;
    let mut bob = connect(&filter, "kick").await?;
    bob.recv_handshake().await?;

    alice.send(&set_password(Some("hunter22"))).await;
    assert_eq!(alice.recv().await?, json!({ "Locked": true }));

    // Bob must now prove he knows the password. He may first hear the lock
    // broadcast, depending on timing.
    let mut msg = bob.recv().await?;
    if msg == json!({ "Locked": true }) {
        msg = bob.recv().await?;
    }
    assert_eq!(msg, json!("AuthRequired"));

    // Alice keeps editing without interruption, and Bob sees nothing until
    // he authenticates.
    alice
        .send(&json!({ "Edit": { "revision": 0, "operation": ["private"] } }))
        .await;
    alice.recv().await?;
    bob.send(&auth("hunter22")).await;
    assert_eq!(bob.recv_snapshot().await?, (1, "private".into()));
    assert_eq!(bob.recv().await?, json!({ "Locked": true }));
    Ok(())
}

#[tokio::test]
async fn test_waiting_client_admitted_when_unlocked() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(config(Some(Database::new(&temp_sqlite_uri()?).await?)));

    let mut alice = connect(&filter, "wait").await?;
    alice.recv_handshake().await?;
    alice.send(&set_password(Some("hunter22"))).await;
    alice.recv().await?;

    let mut bob = connect_locked(&filter, "wait").await?;
    alice.send(&set_password(None)).await;
    assert_eq!(bob.recv_snapshot().await?, (0, String::new()));
    Ok(())
}

#[tokio::test]
async fn test_password_survives_restart() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let database = Database::new(&temp_sqlite_uri()?).await?;

    let first = server(config(Some(database.clone())));
    let mut alice = connect(&first, "durable").await?;
    alice.recv_handshake().await?;
    alice.send(&set_password(Some("hunter22"))).await;
    assert_eq!(alice.recv().await?, json!({ "Locked": true }));

    // A fresh server on the same database still enforces the password, for
    // both sockets and the text endpoint.
    let second = server(config(Some(database)));
    assert_eq!(get_text(&second, "durable", None).await.0, 401);
    let mut bob = connect_locked(&second, "durable").await?;
    bob.send(&auth("hunter22")).await;
    bob.recv_snapshot().await?;
    Ok(())
}

#[tokio::test]
async fn test_failed_attempts_are_rate_limited() -> Result<()> {
    pretty_env_logger::try_init().ok();
    let filter = server(ServerConfig {
        database: Some(Database::new(&temp_sqlite_uri()?).await?),
        limits: Limits {
            auth_failure_delay: Duration::ZERO,
            max_auth_failures_per_minute: 3,
            ..Limits::default()
        },
        ..ServerConfig::default()
    });

    let mut alice = connect(&filter, "limit").await?;
    alice.recv_handshake().await?;
    alice.send(&set_password(Some("hunter22"))).await;
    alice.recv().await?;

    let mut mallory = connect_locked(&filter, "limit").await?;
    for _ in 0..3 {
        mallory.send(&auth("guess")).await;
        assert_eq!(
            mallory.recv().await?,
            json!({ "AuthFailed": "WrongPassword" })
        );
    }
    // Even the right password is refused until the window passes.
    mallory.send(&auth("hunter22")).await;
    assert_eq!(
        mallory.recv().await?,
        json!({ "AuthFailed": "TooManyAttempts" })
    );
    assert_eq!(get_text(&filter, "limit", Some("hunter22")).await.0, 429);
    Ok(())
}
