-- Keep existing blobs until the application has safely copied each one to disk.
ALTER TABLE property_images ADD COLUMN storage_key VARCHAR(64) NULL;
ALTER TABLE property_images MODIFY COLUMN image_data MEDIUMBLOB NULL;
CREATE UNIQUE INDEX idx_property_images_storage_key ON property_images(storage_key);
