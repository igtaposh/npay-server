-- Small, server-generated WebP for the dashboard when CDN delivery fails.
ALTER TABLE admins ADD COLUMN IF NOT EXISTS avatar_thumbnail TEXT;
