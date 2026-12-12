ALTER TABLE properties
    ADD COLUMN address VARCHAR(300) NULL COMMENT 'Room address entered by the owner.',
    ADD COLUMN pin_code VARCHAR(6) NULL COMMENT 'Six-digit Indian postal PIN code.',
    ADD CONSTRAINT ck_properties_pin_code CHECK (pin_code IS NULL OR pin_code REGEXP '^[1-9][0-9]{5}$'),
    ADD INDEX idx_properties_pin_code (pin_code);
