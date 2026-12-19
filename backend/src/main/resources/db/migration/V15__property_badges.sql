ALTER TABLE properties ADD COLUMN badges VARCHAR(1024) NOT NULL DEFAULT '';
UPDATE properties SET badges = 'Negotiable' WHERE negotiable = TRUE;
