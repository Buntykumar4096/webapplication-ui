ALTER TABLE properties MODIFY COLUMN contact_phone VARCHAR(20) NULL;
UPDATE properties SET contact_phone = NULL, contact_consent = FALSE WHERE contact_phone = '';
