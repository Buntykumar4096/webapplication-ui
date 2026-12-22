CREATE TABLE locations (
    location_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    parent_location_id BIGINT UNSIGNED NULL,
    location_level VARCHAR(16) NOT NULL,
    country VARCHAR(100) NOT NULL,
    state_name VARCHAR(100) NULL,
    city_name VARCHAR(100) NULL,
    locality_name VARCHAR(100) NULL,
    pin_code VARCHAR(6) NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    emergency_suspended BOOLEAN NOT NULL DEFAULT FALSE,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_location_level(country,state_name,city_name,locality_name,pin_code),
    INDEX idx_locations_parent(parent_location_id),
    INDEX idx_locations_names(state_name,city_name,locality_name),
    CONSTRAINT fk_locations_parent FOREIGN KEY(parent_location_id) REFERENCES locations(location_id) ON DELETE RESTRICT,
    CONSTRAINT ck_location_level CHECK(location_level IN ('COUNTRY','STATE','CITY','LOCALITY','PIN'))
);

INSERT INTO locations(location_level,country,state_name,city_name,locality_name,pin_code)
VALUES ('COUNTRY','India',NULL,NULL,NULL,NULL),
       ('STATE','India','Bihar',NULL,NULL,NULL);

INSERT INTO locations(parent_location_id,location_level,country,state_name,city_name,locality_name,pin_code)
SELECT s.location_id,'CITY','India','Bihar','Patna',NULL,NULL
FROM locations s
WHERE s.location_level='STATE' AND s.state_name='Bihar';

CREATE TABLE service_capabilities (
    capability_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    capability_code VARCHAR(50) NOT NULL UNIQUE,
    capability_name VARCHAR(100) NOT NULL,
    implemented BOOLEAN NOT NULL DEFAULT FALSE,
    operational_status VARCHAR(20) NOT NULL DEFAULT 'DISABLED',
    description VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT ck_capability_status CHECK(operational_status IN ('AVAILABLE','DEVELOPMENT_REQUIRED','DISABLED'))
);

INSERT INTO service_capabilities(capability_code,capability_name,implemented,operational_status,description) VALUES
('direct_call','Direct Call',0,'DEVELOPMENT_REQUIRED','Call owner only when an active entitlement permits it'),
('search_promotion','Search Promotion',1,'AVAILABLE','Promote listings in location search'),
('featured_placement','Featured Placement',1,'AVAILABLE','Fair-rotation featured placement'),
('premium_highlight','Premium Highlight',1,'AVAILABLE','Visual listing highlighting only'),
('find_students','Find Students',0,'DEVELOPMENT_REQUIRED','Premium owner access to consented student requirements'),
('student_matching_alerts','Student Matching Alerts',0,'DEVELOPMENT_REQUIRED','Matching requirement notifications'),
('send_student_offers','Send Student Offers',0,'DEVELOPMENT_REQUIRED','Send hostel offers to consented requirements'),
('special_offer_marketing','Special Offer Marketing',0,'DEVELOPMENT_REQUIRED','Create and publish hostel special offers'),
('detailed_analytics','Detailed Analytics',0,'DEVELOPMENT_REQUIRED','Listing and service performance analytics'),
('video_upload','Video Upload',0,'DEVELOPMENT_REQUIRED','Upload and display a hostel video tour'),
('photo_limit','Property Photo Limit',1,'AVAILABLE','Property photo count entitlement'),
('daily_offer_limit','Daily Offer Limit',0,'DEVELOPMENT_REQUIRED','Maximum student offers per owner per day'),
('instant_room_alerts','Instant Room Alerts',0,'DEVELOPMENT_REQUIRED','Notify seekers of matching rooms'),
('physical_verification','Physical Verification',0,'DISABLED','Employee-based property verification'),
('verify_and_book','Verify & Book',0,'DISABLED','Employee-based verification and reservation workflow'),
('find_room_for_me','Find Room For Me',0,'DISABLED','Employee-assisted room discovery'),
('local_business_ads','Local Business Advertisement',0,'DEVELOPMENT_REQUIRED','Location-specific business advertising');

CREATE TABLE marketplace_services (
    service_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    stable_service_id VARCHAR(80) NOT NULL UNIQUE,
    service_name VARCHAR(150) NOT NULL,
    description VARCHAR(1000) NOT NULL DEFAULT '',
    icon VARCHAR(80) NOT NULL DEFAULT '',
    category VARCHAR(80) NOT NULL,
    service_type VARCHAR(40) NOT NULL,
    target_customer_type VARCHAR(40) NOT NULL,
    applicable_property_types VARCHAR(500) NOT NULL,
    pricing_model VARCHAR(40) NOT NULL,
    service_status VARCHAR(30) NOT NULL DEFAULT 'DISABLED',
    operational_ready BOOLEAN NOT NULL DEFAULT FALSE,
    launch_at DATETIME(6) NULL,
    display_order INT NOT NULL DEFAULT 100,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT ck_service_type CHECK(service_type IN ('AUTOMATIC','EMPLOYEE_BASED','MANUAL_ADMIN_MANAGED')),
    CONSTRAINT ck_pricing_model CHECK(pricing_model IN ('FREE','ONE_TIME','DURATION','SUBSCRIPTION','CONFIGURABLE_PACKAGE')),
    CONSTRAINT ck_service_status CHECK(service_status IN ('ACTIVE','COMING_SOON','DISABLED','TEMPORARILY_PAUSED','SCHEDULED'))
);

CREATE TABLE marketplace_service_capabilities (
    service_id BIGINT UNSIGNED NOT NULL,
    capability_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY(service_id,capability_id),
    FOREIGN KEY(service_id) REFERENCES marketplace_services(service_id) ON DELETE CASCADE,
    FOREIGN KEY(capability_id) REFERENCES service_capabilities(capability_id) ON DELETE CASCADE
);

CREATE TABLE service_location_configurations (
    configuration_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    service_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NOT NULL,
    configuration_version INT UNSIGNED NOT NULL DEFAULT 1,
    configuration_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    price_paise BIGINT UNSIGNED NOT NULL DEFAULT 0,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    duration_days INT UNSIGNED NULL,
    benefits TEXT NOT NULL,
    effective_from DATETIME(6) NULL,
    effective_to DATETIME(6) NULL,
    published_at DATETIME(6) NULL,
    published_by_user_id BIGINT UNSIGNED NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    INDEX idx_service_location(service_id,location_id,configuration_status,effective_from,effective_to),
    UNIQUE KEY uq_service_location_version(service_id,location_id,configuration_version),
    FOREIGN KEY(service_id) REFERENCES marketplace_services(service_id) ON DELETE CASCADE,
    FOREIGN KEY(location_id) REFERENCES locations(location_id) ON DELETE CASCADE,
    FOREIGN KEY(published_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    CONSTRAINT ck_location_config_status CHECK(configuration_status IN ('DRAFT','PUBLISHED','SCHEDULED','ARCHIVED'))
);

CREATE TABLE service_pricing_options (
    pricing_option_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    service_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NULL,
    duration_days INT UNSIGNED NULL,
    price_paise BIGINT UNSIGNED NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    effective_from DATETIME(6) NULL,
    effective_to DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    INDEX idx_pricing_lookup(service_id,location_id,is_active,effective_from,effective_to),
    FOREIGN KEY(service_id) REFERENCES marketplace_services(service_id) ON DELETE CASCADE,
    FOREIGN KEY(location_id) REFERENCES locations(location_id) ON DELETE CASCADE,
    CONSTRAINT ck_option_price CHECK(price_paise>=0)
);

CREATE TABLE subscription_packages (
    package_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    stable_package_id VARCHAR(80) NOT NULL,
    package_name VARCHAR(150) NOT NULL,
    description VARCHAR(1000) NOT NULL DEFAULT '',
    package_status VARCHAR(30) NOT NULL DEFAULT 'DISABLED',
    package_version INT UNSIGNED NOT NULL DEFAULT 1,
    price_paise BIGINT UNSIGNED NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    validity_days INT UNSIGNED NOT NULL,
    effective_from DATETIME(6) NULL,
    effective_to DATETIME(6) NULL,
    published_at DATETIME(6) NULL,
    published_by_user_id BIGINT UNSIGNED NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_package_version(stable_package_id,package_version),
    INDEX idx_package_lookup(stable_package_id,package_status,effective_from,effective_to),
    FOREIGN KEY(published_by_user_id) REFERENCES users(user_id) ON DELETE SET NULL,
    CONSTRAINT ck_package_status CHECK(package_status IN ('DRAFT','ACTIVE','DISABLED','SCHEDULED','ARCHIVED')),
    CONSTRAINT ck_package_validity CHECK(validity_days>0),
    CONSTRAINT ck_package_price CHECK(price_paise>=0)
);

CREATE TABLE subscription_package_benefits (
    package_benefit_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    package_id BIGINT UNSIGNED NOT NULL,
    capability_id BIGINT UNSIGNED NOT NULL,
    included BOOLEAN NOT NULL DEFAULT TRUE,
    benefit_duration_days INT UNSIGNED NULL,
    usage_limit INT UNSIGNED NULL,
    benefit_metadata TEXT NOT NULL,
    UNIQUE KEY uq_package_capability(package_id,capability_id),
    FOREIGN KEY(package_id) REFERENCES subscription_packages(package_id) ON DELETE CASCADE,
    FOREIGN KEY(capability_id) REFERENCES service_capabilities(capability_id) ON DELETE CASCADE
);

INSERT INTO marketplace_services(stable_service_id,service_name,description,icon,category,service_type,target_customer_type,applicable_property_types,pricing_model,service_status,operational_ready,display_order) VALUES
('promote_room','Promote Room','Promote a room listing in search for the selected duration','trending-up','Room Promotion','AUTOMATIC','OWNER','ROOM','DURATION','ACTIVE',TRUE,10),
('featured_room','Featured Room','Place a room listing in featured rotation','star','Room Promotion','AUTOMATIC','OWNER','ROOM','DURATION','ACTIVE',TRUE,20),
('premium_highlight','Premium Highlight','Add visual highlighting to an eligible room listing','sparkles','Room Promotion','AUTOMATIC','OWNER','ROOM','DURATION','ACTIVE',TRUE,30),
('instant_room_alerts','Instant Room Alerts','Receive matching room alerts','bell','Seeker Alerts','AUTOMATIC','SEEKER','ROOM','SUBSCRIPTION','COMING_SOON',FALSE,40),
('hostel_premium','Hostel & PG Premium','Promote a hostel and access eligible Premium features','badge','Hostel Subscription','AUTOMATIC','OWNER','HOSTEL,PG','SUBSCRIPTION','ACTIVE',TRUE,50),
('local_business_ad','Local Business Advertisement','Display a local business advertisement','store','Advertising','MANUAL_ADMIN_MANAGED','BUSINESS','ALL','CONFIGURABLE_PACKAGE','COMING_SOON',FALSE,60),
('physical_verification','Physical Verification','Employee-assisted physical verification','shield-check','Employee Service','EMPLOYEE_BASED','SEEKER','ROOM,HOSTEL,PG','ONE_TIME','DISABLED',FALSE,70),
('verify_and_book','Verify & Book','Physical verification and written reservation assistance','clipboard-check','Employee Service','EMPLOYEE_BASED','SEEKER','ROOM,HOSTEL,PG','ONE_TIME','DISABLED',FALSE,80),
('find_room_for_me','Find Room For Me','Employee-assisted room discovery','search','Employee Service','EMPLOYEE_BASED','SEEKER','ROOM','ONE_TIME','DISABLED',FALSE,90);

INSERT INTO marketplace_service_capabilities(service_id,capability_id)
SELECT s.service_id,c.capability_id
FROM marketplace_services s
JOIN service_capabilities c
WHERE (s.stable_service_id='promote_room' AND c.capability_code='search_promotion')
   OR (s.stable_service_id='featured_room' AND c.capability_code='featured_placement')
   OR (s.stable_service_id='premium_highlight' AND c.capability_code='premium_highlight')
   OR (s.stable_service_id='instant_room_alerts' AND c.capability_code='instant_room_alerts')
   OR (s.stable_service_id='hostel_premium' AND c.capability_code IN ('direct_call','search_promotion','featured_placement','find_students','student_matching_alerts','send_student_offers','special_offer_marketing','detailed_analytics','video_upload','photo_limit','daily_offer_limit'));

INSERT INTO subscription_packages(stable_package_id,package_name,description,package_status,package_version,price_paise,currency,validity_days,published_at)
VALUES ('hostel_free','Free Hostel Plan','Basic hostel listing and bed inventory management','ACTIVE',1,0,'INR',36500,CURRENT_TIMESTAMP(6)),
       ('hostel_premium','Hostel Premium','Promoted hostel plan for 30 days','ACTIVE',1,49900,'INR',30,CURRENT_TIMESTAMP(6));

INSERT INTO subscription_package_benefits(package_id,capability_id,included,benefit_duration_days,usage_limit,benefit_metadata)
SELECT p.package_id,c.capability_id,c.capability_code='photo_limit',CASE WHEN c.capability_code IN ('search_promotion','featured_placement','direct_call','find_students','student_matching_alerts','send_student_offers','special_offer_marketing','detailed_analytics','video_upload','photo_limit','daily_offer_limit') THEN 30 ELSE NULL END,
       CASE c.capability_code WHEN 'daily_offer_limit' THEN 10 WHEN 'photo_limit' THEN 20 ELSE NULL END,''
FROM subscription_packages p CROSS JOIN service_capabilities c
WHERE p.stable_package_id='hostel_premium'
  AND c.capability_code IN ('direct_call','search_promotion','featured_placement','find_students','student_matching_alerts','send_student_offers','special_offer_marketing','detailed_analytics','video_upload','photo_limit','daily_offer_limit');

INSERT INTO subscription_package_benefits(package_id,capability_id,included,benefit_duration_days,usage_limit,benefit_metadata)
SELECT p.package_id,c.capability_id,TRUE,NULL,5,'{\"property_photo_limit\":5,\"room_types_unlimited\":true,\"bed_inventory\":true,\"messaging\":true}'
FROM subscription_packages p CROSS JOIN service_capabilities c
WHERE p.stable_package_id='hostel_free' AND c.capability_code='photo_limit';

CREATE TABLE subscription_package_locations (
    package_id BIGINT UNSIGNED NOT NULL,
    location_id BIGINT UNSIGNED NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY(package_id,location_id),
    FOREIGN KEY(package_id) REFERENCES subscription_packages(package_id) ON DELETE CASCADE,
    FOREIGN KEY(location_id) REFERENCES locations(location_id) ON DELETE CASCADE
);

INSERT INTO subscription_package_locations(package_id,location_id,is_available)
SELECT p.package_id,l.location_id,TRUE
FROM subscription_packages p
JOIN locations l
WHERE l.location_level='CITY' AND l.country='India' AND l.state_name='Bihar' AND l.city_name='Patna';

INSERT INTO service_location_configurations(service_id,location_id,configuration_status,price_paise,currency,duration_days,benefits,effective_from,published_at)
SELECT s.service_id,l.location_id,'PUBLISHED',
       CASE s.stable_service_id
           WHEN 'promote_room' THEN 17900
           WHEN 'featured_room' THEN 29900
           WHEN 'premium_highlight' THEN 6900
           WHEN 'instant_room_alerts' THEN 2900
           WHEN 'hostel_premium' THEN 49900
           WHEN 'local_business_ad' THEN 49900
           WHEN 'physical_verification' THEN 19900
           WHEN 'verify_and_book' THEN 39900
           WHEN 'find_room_for_me' THEN 69900
       END,
       'INR',
       CASE s.stable_service_id
           WHEN 'promote_room' THEN 30
           WHEN 'featured_room' THEN 30
           WHEN 'premium_highlight' THEN 30
           WHEN 'instant_room_alerts' THEN 30
           WHEN 'hostel_premium' THEN 30
           WHEN 'local_business_ad' THEN 30
           ELSE NULL
       END,
       '{}',
       CURRENT_TIMESTAMP(6),
       CURRENT_TIMESTAMP(6)
FROM marketplace_services s
JOIN locations l
WHERE l.location_level='CITY' AND l.country='India' AND l.state_name='Bihar' AND l.city_name='Patna';

INSERT INTO service_pricing_options(service_id,location_id,duration_days,price_paise,currency,is_active,effective_from)
SELECT s.service_id,l.location_id,v.duration_days,v.price_paise,'INR',TRUE,CURRENT_TIMESTAMP(6)
FROM marketplace_services s
JOIN locations l
JOIN (
    SELECT 'promote_room' stable_service_id,3 duration_days,2900 price_paise UNION ALL
    SELECT 'promote_room',7,4900 UNION ALL
    SELECT 'promote_room',15,9900 UNION ALL
    SELECT 'promote_room',30,17900 UNION ALL
    SELECT 'featured_room',3,4900 UNION ALL
    SELECT 'featured_room',7,9900 UNION ALL
    SELECT 'featured_room',15,17900 UNION ALL
    SELECT 'featured_room',30,29900 UNION ALL
    SELECT 'premium_highlight',7,1900 UNION ALL
    SELECT 'premium_highlight',15,3900 UNION ALL
    SELECT 'premium_highlight',30,6900
) v ON v.stable_service_id=s.stable_service_id
WHERE l.location_level='CITY' AND l.country='India' AND l.state_name='Bihar' AND l.city_name='Patna';
