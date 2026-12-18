ALTER TABLE distributors
    ADD COLUMN IF NOT EXISTS imagekit_file_id TEXT,
    ADD COLUMN IF NOT EXISTS avatar_thumbnail TEXT;

ALTER TABLE retailers
    ADD COLUMN IF NOT EXISTS imagekit_file_id TEXT,
    ADD COLUMN IF NOT EXISTS avatar_thumbnail TEXT;
