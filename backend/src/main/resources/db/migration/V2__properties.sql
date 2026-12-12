CREATE TABLE properties (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 owner_id BIGINT NOT NULL,
 title VARCHAR(100) NOT NULL,
 category VARCHAR(50) NOT NULL,
 city VARCHAR(100) NOT NULL,
 locality VARCHAR(100) NOT NULL,
 monthly_rent_paise BIGINT NOT NULL,
 description VARCHAR(500) NOT NULL DEFAULT '',
 latitude DECIMAL(9,6) NOT NULL,
 longitude DECIMAL(9,6) NOT NULL,
 contact_phone VARCHAR(20) NOT NULL,
 contact_consent BOOLEAN NOT NULL DEFAULT FALSE,
 status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_property_owner FOREIGN KEY(owner_id) REFERENCES users(id),
 CONSTRAINT ck_rent_positive CHECK(monthly_rent_paise > 0),
 CONSTRAINT ck_latitude CHECK(latitude BETWEEN -90 AND 90),
 CONSTRAINT ck_longitude CHECK(longitude BETWEEN -180 AND 180),
 INDEX idx_property_owner(owner_id), INDEX idx_property_city(city, locality),
 INDEX idx_property_location(latitude, longitude), INDEX idx_property_search(status, monthly_rent_paise, category), INDEX idx_property_created(created_at)
);
CREATE TABLE property_images (
 id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 property_id BIGINT NOT NULL,
 image_data MEDIUMBLOB NOT NULL,
 sort_order INT NOT NULL DEFAULT 0,
 FOREIGN KEY(property_id) REFERENCES properties(id) ON DELETE CASCADE,
 INDEX idx_images_property(property_id, sort_order)
);
CREATE TABLE saved_properties (
 user_id BIGINT NOT NULL,
 property_id BIGINT NOT NULL,
 created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id, property_id),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(property_id) REFERENCES properties(id) ON DELETE CASCADE
);
