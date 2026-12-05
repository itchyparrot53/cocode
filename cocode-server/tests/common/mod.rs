use anyhow::{anyhow, Result};
use serde_json::Value;
use warp::{filters::BoxedFilter, test::WsClient, Reply};

/// A test WebSocket client that sends and receives JSON messages.
pub struct JsonSocket(WsClient);

impl JsonSocket {
    pub async fn send(&mut self, msg: &Value) {
        self.0.send_text(msg.to_string()).await
    }

    pub async fn recv(&mut self) -> Result<Value> {
        loop {
            let msg = self.0.recv().await?;
            if msg.is_ping() || msg.is_pong() {
                continue; // Heartbeats are not part of the protocol under test.
            }
            let msg = msg.to_str().map_err(|_| anyhow!("non-string message"))?;
            return Ok(serde_json::from_str(msg)?);
        }
    }

    /// Receives the connection handshake: `Identity`, `Config` and `Snapshot`.
    /// Returns the user ID, snapshot revision, and snapshot text.
    pub async fn recv_handshake(&mut self) -> Result<(u64, u64, String)> {
        let identity = self.recv().await?;
        let id = identity["Identity"]
            .as_u64()
            .ok_or_else(|| anyhow!("expected Identity, got {}", identity))?;
        let config = self.recv().await?;
        if config.get("Config").is_none() {
            return Err(anyhow!("expected Config, got {}", config));
        }
        let (revision, text) = self.recv_snapshot().await?;
        Ok((id, revision, text))
    }

    /// Receives a `Snapshot`, returning its revision and text.
    pub async fn recv_snapshot(&mut self) -> Result<(u64, String)> {
        let msg = self.recv().await?;
        let snapshot = msg
            .get("Snapshot")
            .ok_or_else(|| anyhow!("expected Snapshot, got {}", msg))?;
        let revision = snapshot["revision"]
            .as_u64()
            .ok_or_else(|| anyhow!("missing revision"))?;
        let text = snapshot["text"]
            .as_str()
            .ok_or_else(|| anyhow!("missing text"))?;
        Ok((revision, text.to_string()))
    }

    pub async fn recv_closed(&mut self) -> Result<()> {
        self.0.recv_closed().await.map_err(|e| e.into())
    }
}

/// Connect a new test client WebSocket.
pub async fn connect(
    filter: &BoxedFilter<(impl Reply + 'static,)>,
    id: &str,
) -> Result<JsonSocket> {
    let client = warp::test::ws()
        .path(&format!("/api/socket/{}", id))
        .handshake(filter.clone())
        .await?;
    Ok(JsonSocket(client))
}

/// Check the text route.
pub async fn expect_text(filter: &BoxedFilter<(impl Reply + 'static,)>, id: &str, text: &str) {
    let resp = warp::test::request()
        .path(&format!("/api/text/{}", id))
        .reply(filter)
        .await;
    assert_eq!(resp.status(), 200);
    assert_eq!(resp.body(), text);
}
