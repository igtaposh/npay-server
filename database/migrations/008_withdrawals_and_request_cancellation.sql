ALTER TABLE distributor_update_requests
    DROP CONSTRAINT IF EXISTS distributor_update_requests_status_check;

ALTER TABLE distributor_update_requests
    ADD CONSTRAINT distributor_update_requests_status_check
        CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled'));

-- Existing requests did not record an amount. Keep those amounts unknown.
ALTER TABLE ditributor_withrawal_requests
    ADD COLUMN IF NOT EXISTS amount NUMERIC(14,2) CHECK (amount > 0);
