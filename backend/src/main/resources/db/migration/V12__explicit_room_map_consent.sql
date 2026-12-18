ALTER TABLE properties ADD COLUMN location_shared BOOLEAN NOT NULL DEFAULT FALSE,
 ADD CONSTRAINT ck_shared_location_requires_pin CHECK (location_shared=FALSE OR (latitude IS NOT NULL AND longitude IS NOT NULL));
-- Existing pins stay private until their owner explicitly opts in. Private edit data is retained.
