ALTER TABLE properties
 ADD COLUMN availability_status VARCHAR(24) NOT NULL DEFAULT 'AVAILABLE_NOW',
 ADD COLUMN expected_availability_date DATE NULL,
 ADD COLUMN advance_enquiries BOOLEAN NOT NULL DEFAULT TRUE,
 ADD COLUMN advance_visits BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN occupant_visit_consent BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN availability_remarks VARCHAR(500) NOT NULL DEFAULT '',
 ADD COLUMN availability_version BIGINT NOT NULL DEFAULT 0,
 ADD COLUMN vacancy_reminder_version BIGINT NOT NULL DEFAULT -1,
 ADD COLUMN vacancy_confirmation_version BIGINT NOT NULL DEFAULT -1,
 ADD CONSTRAINT ck_availability_status CHECK (availability_status IN ('AVAILABLE_NOW','UPCOMING_VACANCY','OCCUPIED')),
 ADD CONSTRAINT ck_upcoming_date CHECK (availability_status<>'UPCOMING_VACANCY' OR expected_availability_date IS NOT NULL),
 ADD CONSTRAINT ck_visit_consent CHECK (advance_visits=FALSE OR occupant_visit_consent=TRUE),
 ADD INDEX idx_property_availability(availability_status,expected_availability_date,property_id);
UPDATE properties SET availability_status='OCCUPIED' WHERE status='BOOKED';
CREATE TABLE vacancy_subscriptions (
 property_id BIGINT UNSIGNED NOT NULL,user_id BIGINT UNSIGNED NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 PRIMARY KEY(property_id,user_id),INDEX idx_vacancy_subscriber(user_id),
 FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(user_id)
);
ALTER TABLE communication_notifications
 MODIFY conversation_id BIGINT UNSIGNED NULL,
 ADD COLUMN property_id BIGINT UNSIGNED NULL,
 ADD COLUMN event_key VARCHAR(100) NULL,
 ADD COLUMN link_url VARCHAR(200) NULL,
 ADD UNIQUE KEY uq_notification_event(user_id,event_key),
 ADD FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE;
ALTER TABLE communication_push_queue
 MODIFY conversation_id BIGINT UNSIGNED NULL,
 ADD COLUMN property_id BIGINT UNSIGNED NULL,
 ADD COLUMN event_key VARCHAR(100) NULL,
 ADD COLUMN link_url VARCHAR(200) NULL,
 ADD UNIQUE KEY uq_push_event(subscription_id,event_key),
 ADD FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE;
CREATE TABLE property_visit_requests (
 visit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,property_id BIGINT UNSIGNED NOT NULL,user_id BIGINT UNSIGNED NOT NULL,
 requested_for DATETIME NOT NULL,status VARCHAR(16) NOT NULL DEFAULT 'PENDING',availability_version BIGINT NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),expires_at DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY),
 INDEX idx_visit_owner(property_id,status,visit_id),INDEX idx_visit_seeker(user_id,property_id),INDEX idx_visit_expiry(expires_at),
 FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE,FOREIGN KEY(user_id) REFERENCES users(user_id),
 CHECK(status IN ('PENDING','CONFIRMED','DECLINED','CANCELLED'))
);
