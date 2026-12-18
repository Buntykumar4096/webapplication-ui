CREATE TABLE property_qr_visits (
 property_id BIGINT UNSIGNED NOT NULL,
 visit_date DATE NOT NULL,
 visit_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (property_id, visit_date),
 CONSTRAINT fk_qr_visits_property FOREIGN KEY (property_id) REFERENCES properties(property_id) ON DELETE CASCADE
);
