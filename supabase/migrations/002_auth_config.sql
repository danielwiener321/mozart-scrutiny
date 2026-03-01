-- Add auth_config column to projects table for storing
-- how Scrutiny authenticates with the user's product during audits
alter table projects add column if not exists auth_config jsonb;
