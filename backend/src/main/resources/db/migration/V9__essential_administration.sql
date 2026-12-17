INSERT INTO roles(role_code,role_name,status,is_system_role) VALUES ('SUPER_ADMIN','Website owner','ACTIVE',TRUE);
CREATE TABLE admin_security (
 user_id BIGINT UNSIGNED PRIMARY KEY, permissions VARCHAR(200) NOT NULL DEFAULT '',
 totp_secret TEXT NULL, totp_last_step BIGINT NOT NULL DEFAULT -1, auth_version BIGINT NOT NULL DEFAULT 0,
 must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
 CONSTRAINT fk_admin_security_user FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE RESTRICT
);
CREATE TABLE admin_sessions (
 session_hash CHAR(64) PRIMARY KEY, user_id BIGINT UNSIGNED NOT NULL, auth_version BIGINT NOT NULL,
 expires_at DATETIME(6) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 INDEX idx_admin_sessions_user(user_id), CONSTRAINT fk_admin_sessions_user FOREIGN KEY(user_id) REFERENCES users(user_id) ON DELETE CASCADE
);
CREATE TABLE admin_bootstrap_lock (id INT PRIMARY KEY);
INSERT INTO admin_bootstrap_lock VALUES (1);
CREATE TABLE admin_login_limits (bucket_hash CHAR(64) PRIMARY KEY, window_start DATETIME(6) NOT NULL, attempts INT NOT NULL);
ALTER TABLE properties ADD COLUMN moderation_status VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
 ADD COLUMN moderation_reason VARCHAR(1000) NULL, ADD INDEX idx_properties_moderation(moderation_status,created_at),
 ADD CONSTRAINT ck_moderation_status CHECK(moderation_status IN ('PENDING_REVIEW','APPROVED','REJECTED','UNPUBLISHED'));
ALTER TABLE properties ALTER COLUMN moderation_status SET DEFAULT 'PENDING_REVIEW';
ALTER TABLE users ADD COLUMN block_reason VARCHAR(1000) NULL;
ALTER TABLE feedback ADD COLUMN property_id BIGINT UNSIGNED NULL, ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'GENERAL_FEEDBACK',
 ADD COLUMN internal_remarks VARCHAR(2000) NULL, ADD COLUMN resolution_reason VARCHAR(1000) NULL,
 ADD CONSTRAINT fk_feedback_property FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE SET NULL;
UPDATE feedback SET status=CASE WHEN status='RESOLVED' THEN 'RESOLVED' ELSE 'OPEN' END;
ALTER TABLE feedback ALTER COLUMN status SET DEFAULT 'OPEN';
CREATE TABLE listing_moderation_history (
 moderation_history_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, property_id BIGINT UNSIGNED NOT NULL,
 admin_user_id BIGINT UNSIGNED NOT NULL, previous_status VARCHAR(30) NOT NULL, new_status VARCHAR(30) NOT NULL,
 reason VARCHAR(1000) NOT NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 INDEX idx_moderation_history_property(property_id,created_at),
 FOREIGN KEY(property_id) REFERENCES properties(property_id), FOREIGN KEY(admin_user_id) REFERENCES users(user_id)
);
ALTER TABLE audit_logs ADD COLUMN previous_status VARCHAR(50) NULL, ADD COLUMN new_status VARCHAR(50) NULL,
 ADD COLUMN reason VARCHAR(1000) NULL;