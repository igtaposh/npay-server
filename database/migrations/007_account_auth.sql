ALTER TABLE distributors
    ADD COLUMN IF NOT EXISTS password_hash TEXT,
    ADD COLUMN IF NOT EXISTS distributor_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS remark TEXT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'active', 'suspended', 'closed')),
    ADD COLUMN IF NOT EXISTS login_locked_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER NOT NULL DEFAULT 0
        CHECK (failed_login_attempts >= 0),
    ADD COLUMN IF NOT EXISTS credentials_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

-- Preserve the name from installations that stored it under the old column.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'distributors' AND column_name = 'name'
    ) THEN
        UPDATE distributors SET distributor_name = name
        WHERE distributor_name IS NULL AND name IS NOT NULL;
    END IF;
END $$;

ALTER TABLE retailers ADD COLUMN IF NOT EXISTS remark TEXT;

ALTER TABLE distributors_otps DROP CONSTRAINT IF EXISTS distributors_otps_purpose_check;
ALTER TABLE distributors_otps ADD CONSTRAINT distributors_otps_purpose_check
    CHECK (purpose IN ('verify', 'reset', 'verify_phone'));

ALTER TABLE retailer_otps DROP CONSTRAINT IF EXISTS retailer_otps_purpose_check;
ALTER TABLE retailer_otps ADD CONSTRAINT retailer_otps_purpose_check
    CHECK (purpose IN ('verify', 'reset', 'verify_phone'));

-- The existing admin login and review authorization use this status.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'admins' AND column_name = 'status'
    ) THEN
        ALTER TABLE admins ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active'
            CHECK (status IN ('active', 'suspended'));
        IF EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = current_schema() AND table_name = 'admins' AND column_name = 'is_active'
        ) THEN
            UPDATE admins SET status = 'suspended' WHERE is_active = FALSE;
        END IF;
    END IF;
END $$;

ALTER TABLE admins
    ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS login_locked_until TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
