-- Salted argon2 hash (PHC string format) of the pad's password, if any.
ALTER TABLE document ADD COLUMN password_hash TEXT;
