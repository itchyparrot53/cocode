//! Backend SQLite database handlers for persisting documents.

use std::str::FromStr;
use std::time::Duration;

use anyhow::{bail, Result};
use sqlx::{
    sqlite::{SqliteConnectOptions, SqliteJournalMode},
    ConnectOptions, SqlitePool,
};

/// Represents a document persisted in database storage.
#[derive(sqlx::FromRow, PartialEq, Eq, Clone, Debug)]
pub struct PersistedDocument {
    /// Text content of the document.
    pub text: String,
    /// Language of the document for editor syntax highlighting.
    pub language: Option<String>,
}

/// A driver for database operations wrapping a pool connection.
#[derive(Clone, Debug)]
pub struct Database {
    pool: SqlitePool,
}

impl Database {
    /// Construct a new database from a SQLite connection URI.
    pub async fn new(uri: &str) -> Result<Self> {
        // WAL mode lets reads proceed while a write is in progress, and the busy
        // timeout makes concurrent writers wait instead of failing.
        let options = SqliteConnectOptions::from_str(uri)?
            .create_if_missing(true)
            .journal_mode(SqliteJournalMode::Wal)
            .busy_timeout(Duration::from_secs(5));
        {
            // Create database file if missing, and run migrations.
            let mut conn = options.clone().connect().await?;
            sqlx::migrate!().run(&mut conn).await?;
        }
        Ok(Database {
            pool: SqlitePool::connect_with(options).await?,
        })
    }

    /// Load the text of a document from the database.
    pub async fn load(&self, document_id: &str) -> Result<PersistedDocument> {
        sqlx::query_as(r#"SELECT text, language FROM document WHERE id = $1"#)
            .bind(document_id)
            .fetch_one(&self.pool)
            .await
            .map_err(|e| e.into())
    }

    /// Store the text of a document in the database.
    pub async fn store(&self, document_id: &str, document: &PersistedDocument) -> Result<()> {
        let result = sqlx::query(
            r#"
INSERT INTO
    document (id, text, language)
VALUES
    ($1, $2, $3)
ON CONFLICT(id) DO UPDATE SET
    text = excluded.text,
    language = excluded.language"#,
        )
        .bind(document_id)
        .bind(&document.text)
        .bind(&document.language)
        .execute(&self.pool)
        .await?;
        if result.rows_affected() != 1 {
            bail!(
                "expected store() to receive 1 row affected, but it affected {} rows instead",
                result.rows_affected(),
            );
        }
        Ok(())
    }

    /// Returns the password hash for a document, or `None` if it has no
    /// password or does not exist.
    pub async fn password_hash(&self, document_id: &str) -> Result<Option<String>> {
        let row: Option<(Option<String>,)> =
            sqlx::query_as(r#"SELECT password_hash FROM document WHERE id = $1"#)
                .bind(document_id)
                .fetch_optional(&self.pool)
                .await?;
        Ok(row.and_then(|(hash,)| hash))
    }

    /// Sets or clears a document's password hash. Creates the row from
    /// `document` if it doesn't exist yet; otherwise only the hash changes.
    pub async fn set_password_hash(
        &self,
        document_id: &str,
        hash: Option<&str>,
        document: &PersistedDocument,
    ) -> Result<()> {
        sqlx::query(
            r#"
INSERT INTO
    document (id, text, language, password_hash)
VALUES
    ($1, $2, $3, $4)
ON CONFLICT(id) DO UPDATE SET
    password_hash = excluded.password_hash"#,
        )
        .bind(document_id)
        .bind(&document.text)
        .bind(&document.language)
        .bind(hash)
        .execute(&self.pool)
        .await?;
        Ok(())
    }

    /// Count the number of documents in the database.
    pub async fn count(&self) -> Result<usize> {
        let row: (i64,) = sqlx::query_as("SELECT count(*) FROM document")
            .fetch_one(&self.pool)
            .await?;
        Ok(row.0 as usize)
    }
}
