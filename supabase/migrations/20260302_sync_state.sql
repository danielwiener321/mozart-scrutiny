-- Add last_synced_at to integrations table for sync tracking
ALTER TABLE integrations ADD COLUMN IF NOT EXISTS last_synced_at timestamptz;
