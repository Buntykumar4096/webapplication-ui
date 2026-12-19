ALTER TABLE properties ADD COLUMN negotiable BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE conversations (
 conversation_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 property_id BIGINT UNSIGNED NOT NULL,owner_id BIGINT UNSIGNED NOT NULL,seeker_id BIGINT UNSIGNED NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 UNIQUE KEY uq_conversation(property_id,owner_id,seeker_id),INDEX idx_conv_owner(owner_id),INDEX idx_conv_seeker(seeker_id),
 FOREIGN KEY(property_id) REFERENCES properties(property_id),FOREIGN KEY(owner_id) REFERENCES users(user_id),FOREIGN KEY(seeker_id) REFERENCES users(user_id),CHECK(owner_id<>seeker_id)
);
CREATE TABLE conversation_members (
 conversation_id BIGINT UNSIGNED NOT NULL,user_id BIGINT UNSIGNED NOT NULL,
 archived BOOLEAN NOT NULL DEFAULT FALSE,muted BOOLEAN NOT NULL DEFAULT FALSE,blocked BOOLEAN NOT NULL DEFAULT FALSE,
 PRIMARY KEY(conversation_id,user_id),FOREIGN KEY(conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE,FOREIGN KEY(user_id) REFERENCES users(user_id)
);
CREATE TABLE rent_offers (
 offer_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,conversation_id BIGINT UNSIGNED NOT NULL,proposer_id BIGINT UNSIGNED NOT NULL,
 parent_id BIGINT UNSIGNED NULL,client_id CHAR(36) NOT NULL,amount_paise BIGINT NOT NULL,move_in DATE NOT NULL,stay_months INT NOT NULL,remarks VARCHAR(500) NOT NULL DEFAULT '',
 status VARCHAR(20) NOT NULL DEFAULT 'PENDING',version INT NOT NULL DEFAULT 0,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),valid_until DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 7 DAY),expires_at DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY),
 UNIQUE KEY uq_offer_client(proposer_id,client_id),INDEX idx_offer_conv(conversation_id,offer_id),INDEX idx_offer_expiry(expires_at),INDEX idx_offer_valid(status,valid_until),
 FOREIGN KEY(conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE,FOREIGN KEY(proposer_id) REFERENCES users(user_id),
 CHECK(amount_paise>0 AND amount_paise<=1000000000),CHECK(stay_months BETWEEN 1 AND 120),CHECK(status IN ('PENDING','COUNTERED','ACCEPTED','REJECTED','WITHDRAWN','EXPIRED'))
);
CREATE TABLE chat_messages (
 message_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,conversation_id BIGINT UNSIGNED NOT NULL,sender_id BIGINT UNSIGNED NOT NULL,client_id CHAR(36) NOT NULL,
 body VARCHAR(2000) NOT NULL DEFAULT '',offer_id BIGINT UNSIGNED NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),expires_at DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY),delivered_at DATETIME(6) NULL,seen_at DATETIME(6) NULL,
 UNIQUE KEY uq_message_client(sender_id,client_id),INDEX idx_message_conv(conversation_id,message_id),INDEX idx_message_expiry(expires_at),
 FOREIGN KEY(conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE,FOREIGN KEY(sender_id) REFERENCES users(user_id),FOREIGN KEY(offer_id) REFERENCES rent_offers(offer_id) ON DELETE SET NULL
);
CREATE TABLE communication_notifications (
 notification_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,conversation_id BIGINT UNSIGNED NOT NULL,kind VARCHAR(20) NOT NULL,
 title VARCHAR(120) NOT NULL,unread_count INT NOT NULL DEFAULT 1,read_at DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),expires_at DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY),
 UNIQUE KEY uq_notification_group(user_id,conversation_id,kind),INDEX idx_notification_expiry(expires_at),INDEX idx_notification_user(user_id,expires_at),
 FOREIGN KEY(user_id) REFERENCES users(user_id),FOREIGN KEY(conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE
);
CREATE TABLE communication_preferences(user_id BIGINT UNSIGNED PRIMARY KEY,messages BOOLEAN NOT NULL DEFAULT TRUE,offers BOOLEAN NOT NULL DEFAULT TRUE,push_enabled BOOLEAN NOT NULL DEFAULT FALSE,previews BOOLEAN NOT NULL DEFAULT FALSE,FOREIGN KEY(user_id) REFERENCES users(user_id));
CREATE TABLE communication_tickets(ticket_hash CHAR(64) PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,expires_at DATETIME(6) NOT NULL,INDEX idx_ticket_expiry(expires_at),FOREIGN KEY(user_id) REFERENCES users(user_id));
CREATE TABLE push_subscriptions(subscription_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL,endpoint_hash CHAR(64) NOT NULL UNIQUE,endpoint VARCHAR(2048) NOT NULL,p256dh VARCHAR(200) NOT NULL,auth VARCHAR(100) NOT NULL,device_token CHAR(64) NOT NULL,created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),INDEX idx_push_user(user_id),FOREIGN KEY(user_id) REFERENCES users(user_id));
CREATE TABLE communication_push_queue(delivery_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,subscription_id BIGINT UNSIGNED NOT NULL,conversation_id BIGINT UNSIGNED NOT NULL,kind VARCHAR(20) NOT NULL,title VARCHAR(120) NOT NULL,attempts INT NOT NULL DEFAULT 0,next_attempt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),expires_at DATETIME(6) NOT NULL DEFAULT (CURRENT_TIMESTAMP(6)+INTERVAL 30 DAY),UNIQUE KEY uq_push_group(subscription_id,conversation_id,kind),INDEX idx_push_due(next_attempt),INDEX idx_push_expiry(expires_at),FOREIGN KEY(subscription_id) REFERENCES push_subscriptions(subscription_id) ON DELETE CASCADE,FOREIGN KEY(conversation_id) REFERENCES conversations(conversation_id) ON DELETE CASCADE);
