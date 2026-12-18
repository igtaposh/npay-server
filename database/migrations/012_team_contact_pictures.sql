ALTER TABLE team_contacts
    ADD COLUMN IF NOT EXISTS imagekit_file_id TEXT,
    ADD COLUMN IF NOT EXISTS avatar_thumbnail TEXT;
