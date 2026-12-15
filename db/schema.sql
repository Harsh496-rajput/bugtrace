-- Apply with a server-only database role. Never expose the connection string to clients.
CREATE TABLE IF NOT EXISTS workspaces (
 owner_id text PRIMARY KEY,
 data jsonb NOT NULL DEFAULT '{"projects":[],"issues":[],"events":[],"alerts":[],"releases":[]}'::jsonb
);
CREATE TABLE IF NOT EXISTS project_keys (
 key_hash text PRIMARY KEY,
 owner_id text NOT NULL REFERENCES workspaces(owner_id) ON DELETE CASCADE,
 project_id uuid NOT NULL
);
CREATE INDEX IF NOT EXISTS project_keys_owner ON project_keys(owner_id);
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_keys ENABLE ROW LEVEL SECURITY;
-- No public/anon policies. Use a dedicated backend role with table ownership.
