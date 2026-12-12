-- Adopt the inspected Plasmit conventions for the RoomKhojo domain.
-- Existing applied migrations are intentionally unchanged.
ALTER TABLE properties DROP FOREIGN KEY fk_property_owner;
ALTER TABLE property_images DROP FOREIGN KEY property_images_ibfk_1;
ALTER TABLE refresh_tokens DROP FOREIGN KEY refresh_tokens_ibfk_1;
ALTER TABLE saved_properties DROP FOREIGN KEY saved_properties_ibfk_1,
    DROP FOREIGN KEY saved_properties_ibfk_2;
ALTER TABLE user_roles DROP FOREIGN KEY user_roles_ibfk_1,
    DROP FOREIGN KEY user_roles_ibfk_2;

ALTER TABLE users
    CHANGE COLUMN id user_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    CHANGE COLUMN name display_name VARCHAR(180) NOT NULL COMMENT 'User display name.',
    ADD COLUMN mobile_no VARCHAR(30) NULL COMMENT 'Mobile number.',
    ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Soft active flag.',
    ADD COLUMN last_login_at DATETIME(6) NULL COMMENT 'Last successful login.',
    MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    MODIFY COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Identity: RoomKhojo owner and searcher accounts.';

ALTER TABLE roles
    CHANGE COLUMN id role_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    CHANGE COLUMN name role_code VARCHAR(80) NOT NULL COMMENT 'Unique role code.',
    ADD COLUMN role_name VARCHAR(120) NULL COMMENT 'Role display name.',
    ADD COLUMN is_system_role BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Access: Application role master.';
UPDATE roles SET role_name = CASE role_code WHEN 'TENANT' THEN 'Room searcher'
    WHEN 'OWNER' THEN 'Room owner' WHEN 'ADMIN' THEN 'Administrator' ELSE role_code END;
ALTER TABLE roles MODIFY COLUMN role_name VARCHAR(120) NOT NULL;

ALTER TABLE user_roles
    DROP PRIMARY KEY,
    MODIFY COLUMN user_id BIGINT UNSIGNED NOT NULL,
    MODIFY COLUMN role_id BIGINT UNSIGNED NOT NULL,
    ADD COLUMN user_role_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST,
    ADD CONSTRAINT uk_user_roles_user_id_role_id UNIQUE (user_id, role_id),
    ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Access: User to role assignments.';

ALTER TABLE refresh_tokens
    CHANGE COLUMN id refresh_token_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    MODIFY COLUMN user_id BIGINT UNSIGNED NOT NULL,
    MODIFY COLUMN expires_at DATETIME(6) NOT NULL,
    MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Identity: Hashed rotating refresh credentials; no raw secrets.';

ALTER TABLE properties
    CHANGE COLUMN id property_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    CHANGE COLUMN owner_id owner_user_id BIGINT UNSIGNED NOT NULL COMMENT 'Listing owner reference.',
    ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE,
    MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    MODIFY COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Marketplace: Rooms, PGs and flats offered by owners.';
UPDATE properties SET created_by_user_id = owner_user_id, updated_by_user_id = owner_user_id;

ALTER TABLE property_images
    CHANGE COLUMN id property_image_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    MODIFY COLUMN property_id BIGINT UNSIGNED NOT NULL,
    MODIFY COLUMN storage_key VARCHAR(500) NULL COMMENT 'Generated external file storage key.',
    ADD COLUMN file_url VARCHAR(500) NULL COMMENT 'Public image endpoint URL.',
    ADD COLUMN file_name VARCHAR(255) NULL,
    ADD COLUMN mime_type VARCHAR(120) NULL,
    ADD COLUMN file_size_bytes BIGINT UNSIGNED NULL,
    ADD COLUMN file_hash VARCHAR(128) NULL COMMENT 'SHA-256 of the stored sanitized photo.',
    ADD COLUMN uploaded_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Marketplace: Room photo file references and metadata.';
UPDATE property_images i JOIN properties p ON p.property_id = i.property_id
    SET i.file_url = CONCAT('/api/v1/properties/images/', i.property_image_id),
        i.file_name = i.storage_key, i.mime_type = 'image/jpeg',
        i.uploaded_by_user_id = p.owner_user_id, i.created_by_user_id = p.owner_user_id,
        i.updated_by_user_id = p.owner_user_id;

ALTER TABLE saved_properties
    DROP PRIMARY KEY,
    MODIFY COLUMN user_id BIGINT UNSIGNED NOT NULL,
    MODIFY COLUMN property_id BIGINT UNSIGNED NOT NULL,
    ADD COLUMN saved_property_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY FIRST,
    ADD CONSTRAINT uk_saved_properties_user_id_property_id UNIQUE (user_id, property_id),
    MODIFY COLUMN created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    ADD COLUMN updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    ADD COLUMN created_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN updated_by_user_id BIGINT UNSIGNED NULL,
    COMMENT = 'Marketplace: Rooms saved by a searcher.';
UPDATE saved_properties SET created_by_user_id = user_id, updated_by_user_id = user_id;

ALTER TABLE user_roles
    ADD CONSTRAINT fk_user_roles_user_id FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT fk_user_roles_role_id FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE refresh_tokens ADD CONSTRAINT fk_refresh_tokens_user_id
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE properties ADD CONSTRAINT fk_properties_owner_user_id
    FOREIGN KEY (owner_user_id) REFERENCES users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE property_images
    ADD CONSTRAINT fk_property_images_property_id FOREIGN KEY (property_id) REFERENCES properties(property_id) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT fk_property_images_uploaded_by_user_id FOREIGN KEY (uploaded_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE saved_properties
    ADD CONSTRAINT fk_saved_properties_user_id FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT fk_saved_properties_property_id FOREIGN KEY (property_id) REFERENCES properties(property_id) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE audit_logs (
    audit_log_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Table primary key.',
    user_id BIGINT UNSIGNED NULL COMMENT 'Actor reference.',
    event_type VARCHAR(80) NOT NULL,
    entity_table VARCHAR(120) NOT NULL,
    entity_id BIGINT UNSIGNED NULL,
    change_summary TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_by_user_id BIGINT UNSIGNED NULL,
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    updated_by_user_id BIGINT UNSIGNED NULL,
    PRIMARY KEY (audit_log_id),
    KEY idx_audit_logs_user_id (user_id),
    KEY idx_audit_logs_entity (entity_table, entity_id),
    KEY idx_audit_logs_created_at (created_at),
    CONSTRAINT fk_audit_logs_user_id FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
    COMMENT = 'Audit: Account and marketplace action history.';

ALTER TABLE users CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE roles CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE user_roles CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE refresh_tokens CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE properties CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE property_images CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE saved_properties CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE users
    ADD CONSTRAINT fk_users_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_users_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE roles
    ADD CONSTRAINT fk_roles_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_roles_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE user_roles
    ADD CONSTRAINT fk_user_roles_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_user_roles_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE refresh_tokens
    ADD CONSTRAINT fk_refresh_tokens_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_refresh_tokens_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE properties
    ADD CONSTRAINT fk_properties_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_properties_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE property_images
    ADD CONSTRAINT fk_property_images_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_property_images_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE saved_properties
    ADD CONSTRAINT fk_saved_properties_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_saved_properties_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE audit_logs
    ADD CONSTRAINT fk_audit_logs_created_by_user_id FOREIGN KEY (created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT fk_audit_logs_updated_by_user_id FOREIGN KEY (updated_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL ON UPDATE CASCADE;
