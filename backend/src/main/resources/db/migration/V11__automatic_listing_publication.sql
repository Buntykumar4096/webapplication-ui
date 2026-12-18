ALTER TABLE properties ALTER COLUMN moderation_status SET DEFAULT 'APPROVED';
-- Remove the old mandatory approval queue; explicit administrator restrictions remain intact.
UPDATE properties SET moderation_status='APPROVED',moderation_reason=NULL
WHERE moderation_status='PENDING_REVIEW' AND is_active=TRUE AND status IN ('PUBLISHED','BOOKED');
