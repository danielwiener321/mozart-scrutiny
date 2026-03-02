-- API tokens for /api/v1 public endpoints (Bearer token auth)
create table if not exists api_tokens (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null default 'Default',
  token text not null unique,
  revoked_at timestamptz,
  last_used_at timestamptz,
  created_at timestamptz default now() not null
);

create index idx_api_tokens_user on api_tokens(user_id);
create unique index idx_api_tokens_token on api_tokens(token);

-- RLS: users can manage their own tokens via the UI
alter table api_tokens enable row level security;

create policy "Users can view own api tokens"
  on api_tokens for select using (auth.uid() = user_id);
create policy "Users can create own api tokens"
  on api_tokens for insert with check (auth.uid() = user_id);
create policy "Users can update own api tokens"
  on api_tokens for update using (auth.uid() = user_id);
create policy "Users can delete own api tokens"
  on api_tokens for delete using (auth.uid() = user_id);
