ALTER TABLE properties
    MODIFY COLUMN latitude DECIMAL(9,6) NULL,
    MODIFY COLUMN longitude DECIMAL(9,6) NULL,
    ADD CONSTRAINT ck_property_coordinate_pair CHECK (
        (latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL)
    );
