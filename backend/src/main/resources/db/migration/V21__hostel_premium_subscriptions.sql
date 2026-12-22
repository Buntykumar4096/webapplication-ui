CREATE TABLE hostel_subscriptions (
    subscription_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    owner_user_id BIGINT UNSIGNED NOT NULL,
    property_id BIGINT UNSIGNED NOT NULL,
    package_id BIGINT UNSIGNED NOT NULL,
    package_version INT UNSIGNED NOT NULL,
    purchased_price_paise BIGINT UNSIGNED NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    starts_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'SIMULATED',
    subscription_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    benefit_snapshot TEXT NOT NULL,
    activation_key CHAR(64) NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_hostel_subscription_activation(activation_key),
    INDEX idx_hostel_subscription_owner(owner_user_id,subscription_status,expires_at),
    INDEX idx_hostel_subscription_property(property_id,subscription_status,expires_at),
    FOREIGN KEY(owner_user_id) REFERENCES users(user_id),
    FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE,
    FOREIGN KEY(package_id) REFERENCES subscription_packages(package_id),
    CONSTRAINT ck_hostel_subscription_payment CHECK(payment_status IN ('SIMULATED','PENDING','PAID','REFUNDED','FAILED')),
    CONSTRAINT ck_hostel_subscription_status CHECK(subscription_status IN ('ACTIVE','EXPIRED','CANCELLED','EMERGENCY_SUSPENDED'))
);

CREATE TABLE hostel_subscription_events (
    event_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    subscription_id BIGINT UNSIGNED NOT NULL,
    event_type VARCHAR(40) NOT NULL,
    reason VARCHAR(1000) NOT NULL DEFAULT '',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    created_by_user_id BIGINT UNSIGNED NULL,
    FOREIGN KEY(subscription_id) REFERENCES hostel_subscriptions(subscription_id) ON DELETE CASCADE,
    FOREIGN KEY(created_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_hostel_subscription_events(subscription_id,created_at)
);
