ALTER TABLE service_operators
    ADD COLUMN IF NOT EXISTS imagekit_file_id TEXT,
    ADD COLUMN IF NOT EXISTS logo_thumbnail TEXT;
