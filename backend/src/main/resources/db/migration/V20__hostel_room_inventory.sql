ALTER TABLE properties
    ADD COLUMN listing_kind VARCHAR(16) NOT NULL DEFAULT 'ROOM',
    ADD COLUMN hostel_category VARCHAR(16) NULL,
    ADD COLUMN hostel_rules VARCHAR(2000) NOT NULL DEFAULT '',
    ADD COLUMN entry_time TIME NULL,
    ADD COLUMN exit_time TIME NULL,
    ADD COLUMN security_deposit_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN admission_fee_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
    ADD COLUMN nearby_colleges VARCHAR(1000) NOT NULL DEFAULT '',
    ADD COLUMN nearby_coaching VARCHAR(1000) NOT NULL DEFAULT '',
    ADD COLUMN nearby_landmarks VARCHAR(1000) NOT NULL DEFAULT '',
    ADD INDEX idx_properties_listing_kind(listing_kind,moderation_status),
    ADD CONSTRAINT ck_property_listing_kind CHECK(listing_kind IN ('ROOM','HOSTEL','PG')),
    ADD CONSTRAINT ck_hostel_category CHECK(hostel_category IS NULL OR hostel_category IN ('BOYS','GIRLS','COED'));

CREATE TABLE hostel_facility_options (
    facility_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    facility_code VARCHAR(50) NOT NULL UNIQUE,
    facility_name VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INT NOT NULL DEFAULT 100
);

INSERT INTO hostel_facility_options(facility_code,facility_name,display_order) VALUES
('wifi','Wi-Fi',10),('food_mess','Food/Mess',20),('ro_water','RO Drinking Water',30),
('cctv','CCTV',40),('power_backup','Power Backup',50),('study_table','Study Table',60),
('laundry','Laundry',70),('parking','Parking',80),('ac','AC',90),('geyser','Geyser',100),
('housekeeping','Housekeeping',110),('security','Security',120),
('biometric_entry','Biometric Entry',130),('common_area','Common Area',140);

CREATE TABLE property_hostel_facilities (
    property_id BIGINT UNSIGNED NOT NULL,
    facility_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY(property_id,facility_id),
    FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE,
    FOREIGN KEY(facility_id) REFERENCES hostel_facility_options(facility_id) ON DELETE CASCADE
);

CREATE TABLE hostel_room_types (
    hostel_room_type_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    property_id BIGINT UNSIGNED NOT NULL,
    room_type_name VARCHAR(50) NOT NULL,
    monthly_rent_paise BIGINT UNSIGNED NOT NULL,
    total_rooms INT UNSIGNED NOT NULL DEFAULT 0,
    total_beds INT UNSIGNED NOT NULL,
    occupied_beds INT UNSIGNED NOT NULL DEFAULT 0,
    ac_type VARCHAR(16) NOT NULL DEFAULT 'NON_AC',
    bathroom_type VARCHAR(16) NOT NULL DEFAULT 'COMMON',
    food_included BOOLEAN NOT NULL DEFAULT FALSE,
    availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE',
    description VARCHAR(1000) NOT NULL DEFAULT '',
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    INDEX idx_hostel_room_property(property_id,availability_status),
    FOREIGN KEY(property_id) REFERENCES properties(property_id) ON DELETE CASCADE,
    CONSTRAINT ck_hostel_ac_type CHECK(ac_type IN ('AC','NON_AC')),
    CONSTRAINT ck_hostel_bathroom CHECK(bathroom_type IN ('ATTACHED','COMMON')),
    CONSTRAINT ck_hostel_room_availability CHECK(availability_status IN ('AVAILABLE','LIMITED','FULL')),
    CONSTRAINT ck_hostel_bed_capacity CHECK(occupied_beds<=total_beds),
    CONSTRAINT ck_hostel_rent CHECK(monthly_rent_paise>0)
);

ALTER TABLE property_images
    ADD COLUMN hostel_room_type_id BIGINT UNSIGNED NULL,
    ADD INDEX idx_property_room_photos(hostel_room_type_id),
    ADD CONSTRAINT fk_property_room_photo FOREIGN KEY(hostel_room_type_id) REFERENCES hostel_room_types(hostel_room_type_id) ON DELETE SET NULL;
