ALTER TABLE users
 ADD COLUMN email_verified_at DATETIME(6) NULL,
 ADD COLUMN mobile_verified_at DATETIME(6) NULL,
 ADD COLUMN registration_pending BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN password_login BOOLEAN NOT NULL DEFAULT TRUE,
 ADD COLUMN google_subject VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NULL,
 ADD COLUMN session_version BIGINT NOT NULL DEFAULT 0,
 ADD CONSTRAINT uk_users_google_subject UNIQUE (google_subject);
CREATE TABLE auth_otps (
 user_id BIGINT UNSIGNED NOT NULL, purpose VARCHAR(20) NOT NULL,
 challenge CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 code_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 pending_password VARCHAR(100) NULL, attempts INT NOT NULL DEFAULT 0,
 expires_at DATETIME(6) NOT NULL, sent_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 PRIMARY KEY(user_id,purpose), UNIQUE KEY uk_otp_challenge(challenge), INDEX idx_otp_expiry(expires_at),
 FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE auth_reset_grants (
 token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL, expires_at DATETIME(6) NOT NULL,
 INDEX idx_reset_user(user_id), INDEX idx_reset_expiry(expires_at),
 FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE auth_rate_limits (bucket_hash CHAR(64) PRIMARY KEY, window_start DATETIME(6) NOT NULL, attempts INT NOT NULL);
CREATE TABLE auth_google_nonces (nonce_hash CHAR(64) PRIMARY KEY, expires_at DATETIME(6) NOT NULL, INDEX idx_nonce_expiry(expires_at));
