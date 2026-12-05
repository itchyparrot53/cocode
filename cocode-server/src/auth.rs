//! Password hashing and brute-force protection for locked pads.

use std::time::Duration;

use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use parking_lot::Mutex;
use tokio::sync::Semaphore;
use tokio::time::Instant;

/// Minimum and maximum password lengths, in characters.
pub const MIN_PASSWORD_CHARS: usize = 4;
/// Upper bound keeps hashing cost predictable.
pub const MAX_PASSWORD_CHARS: usize = 128;

/// Each argon2 hash uses ~19 MiB of memory, so cap how many run at once.
static HASH_PERMITS: Semaphore = Semaphore::const_new(4);

/// Hashes a password with a random salt, returning a PHC-format string.
pub async fn hash_password(password: String) -> anyhow::Result<String> {
    let _permit = HASH_PERMITS.acquire().await?;
    tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut rand::rngs::OsRng);
        Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map(|hash| hash.to_string())
            .map_err(|e| anyhow::anyhow!("failed to hash password: {}", e))
    })
    .await?
}

/// Checks a password against a stored PHC-format hash.
pub async fn verify_password(password: String, hash: String) -> bool {
    let Ok(_permit) = HASH_PERMITS.acquire().await else {
        return false;
    };
    tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash)
            .map(|parsed| {
                Argon2::default()
                    .verify_password(password.as_bytes(), &parsed)
                    .is_ok()
            })
            .unwrap_or(false)
    })
    .await
    .unwrap_or(false)
}

/// Validates a new password, returning a message for the user if unsuitable.
pub fn validate_password(password: &str) -> Result<(), String> {
    let chars = password.chars().count();
    if chars < MIN_PASSWORD_CHARS {
        return Err(format!(
            "Passwords need at least {} characters.",
            MIN_PASSWORD_CHARS
        ));
    }
    if chars > MAX_PASSWORD_CHARS {
        return Err(format!(
            "Passwords can be at most {} characters.",
            MAX_PASSWORD_CHARS
        ));
    }
    Ok(())
}

/// Counts failed attempts on one pad within a rolling one-minute window.
pub struct AttemptLimiter {
    max_per_minute: u32,
    state: Mutex<(Instant, u32)>,
}

impl AttemptLimiter {
    /// Creates a limiter allowing `max_per_minute` failures per minute.
    pub fn new(max_per_minute: u32) -> Self {
        Self {
            max_per_minute,
            state: Mutex::new((Instant::now(), 0)),
        }
    }

    /// Returns whether another attempt is allowed right now.
    pub fn allowed(&self) -> bool {
        let mut state = self.state.lock();
        if state.0.elapsed() >= Duration::from_secs(60) {
            *state = (Instant::now(), 0);
        }
        state.1 < self.max_per_minute
    }

    /// Records a failed attempt.
    pub fn record_failure(&self) {
        let mut state = self.state.lock();
        if state.0.elapsed() >= Duration::from_secs(60) {
            *state = (Instant::now(), 0);
        }
        state.1 += 1;
    }
}
