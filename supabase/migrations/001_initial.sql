-- Scrutiny UX Auditor - Initial Schema
-- ============================================

-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================
-- ENUMS
-- ============================================

create type severity_level as enum ('critical', 'major', 'minor', 'cosmetic');
create type finding_category as enum ('functional', 'ux', 'accessibility', 'performance', 'visual');
create type audit_status as enum ('pending', 'running', 'completed', 'failed', 'cancelled');
create type journey_priority as enum ('critical', 'high', 'medium', 'low');
create type knowledge_source as enum ('crawl', 'github', 'linear', 'jira', 'manual', 'api_docs');
create type knowledge_type as enum ('page', 'feature', 'navigation', 'form', 'cta', 'documentation', 'issue', 'pr', 'persona', 'other');
create type integration_provider as enum ('github', 'linear', 'jira', 'notion', 'slack', 'figma');
create type llm_provider as enum ('openai', 'anthropic', 'google');

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- ============================================

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  tier text default 'free' check (tier in ('free', 'tier1', 'tier2', 'tier3')),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index idx_profiles_tier on profiles(tier);

-- ============================================
-- PROJECTS
-- ============================================

create table projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  url text,
  description text,
  github_repo text,
  linear_team text,
  jira_project text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index idx_projects_user on projects(user_id);
create index idx_projects_created on projects(created_at desc);

-- ============================================
-- KNOWLEDGE ITEMS (Product Brain)
-- ============================================

create table knowledge_items (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  source knowledge_source not null,
  type knowledge_type not null,
  title text,
  content text,
  url text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz default now() not null
);

create index idx_knowledge_project on knowledge_items(project_id);
create index idx_knowledge_source on knowledge_items(source);
create index idx_knowledge_type on knowledge_items(type);

-- ============================================
-- JOURNEYS
-- ============================================

create table journeys (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  name text not null,
  persona text,
  priority journey_priority default 'medium',
  auto_generated boolean default false,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index idx_journeys_project on journeys(project_id);
create index idx_journeys_priority on journeys(priority);

-- ============================================
-- JOURNEY STEPS
-- ============================================

create table journey_steps (
  id uuid primary key default uuid_generate_v4(),
  journey_id uuid not null references journeys(id) on delete cascade,
  step_order integer not null,
  action text not null,
  expected_outcome text,
  created_at timestamptz default now() not null
);

create index idx_steps_journey on journey_steps(journey_id);
create unique index idx_steps_order on journey_steps(journey_id, step_order);

-- ============================================
-- AUDITS
-- ============================================

create table audits (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  status audit_status default 'pending',
  score integer check (score >= 0 and score <= 100),
  summary text,
  config jsonb default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now() not null
);

create index idx_audits_project on audits(project_id);
create index idx_audits_status on audits(status);
create index idx_audits_created on audits(created_at desc);

-- ============================================
-- FINDINGS
-- ============================================

create table findings (
  id uuid primary key default uuid_generate_v4(),
  audit_id uuid not null references audits(id) on delete cascade,
  journey_id uuid references journeys(id) on delete set null,
  step_index integer,
  severity severity_level not null,
  category finding_category not null,
  title text not null,
  description text,
  page_url text,
  screenshot_url text,
  video_url text,
  suggested_fix text,
  heuristic text,
  exported_to jsonb default '[]'::jsonb,
  created_at timestamptz default now() not null
);

create index idx_findings_audit on findings(audit_id);
create index idx_findings_journey on findings(journey_id);
create index idx_findings_severity on findings(severity);
create index idx_findings_category on findings(category);

-- ============================================
-- INTEGRATIONS
-- ============================================

create table integrations (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  provider integration_provider not null,
  access_token_encrypted text,
  config jsonb default '{}'::jsonb,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index idx_integrations_project on integrations(project_id);
create unique index idx_integrations_unique on integrations(project_id, provider);

-- ============================================
-- LLM KEYS (BYOK)
-- ============================================

create table llm_keys (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider llm_provider not null,
  api_key_encrypted text not null,
  is_valid boolean default true,
  last_tested_at timestamptz,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index idx_llm_keys_user on llm_keys(user_id);
create unique index idx_llm_keys_unique on llm_keys(user_id, provider);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

alter table profiles enable row level security;
alter table projects enable row level security;
alter table knowledge_items enable row level security;
alter table journeys enable row level security;
alter table journey_steps enable row level security;
alter table audits enable row level security;
alter table findings enable row level security;
alter table integrations enable row level security;
alter table llm_keys enable row level security;

-- Profiles: users can only access their own profile
create policy "Users can view own profile"
  on profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on profiles for insert with check (auth.uid() = id);

-- Projects: users can only access their own projects
create policy "Users can view own projects"
  on projects for select using (auth.uid() = user_id);
create policy "Users can create projects"
  on projects for insert with check (auth.uid() = user_id);
create policy "Users can update own projects"
  on projects for update using (auth.uid() = user_id);
create policy "Users can delete own projects"
  on projects for delete using (auth.uid() = user_id);

-- Knowledge items: accessible via project ownership
create policy "Users can view project knowledge"
  on knowledge_items for select using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can create project knowledge"
  on knowledge_items for insert with check (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can delete project knowledge"
  on knowledge_items for delete using (
    project_id in (select id from projects where user_id = auth.uid())
  );

-- Journeys: accessible via project ownership
create policy "Users can view project journeys"
  on journeys for select using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can create project journeys"
  on journeys for insert with check (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can update project journeys"
  on journeys for update using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can delete project journeys"
  on journeys for delete using (
    project_id in (select id from projects where user_id = auth.uid())
  );

-- Journey steps: accessible via journey -> project ownership
create policy "Users can view journey steps"
  on journey_steps for select using (
    journey_id in (
      select j.id from journeys j
      join projects p on p.id = j.project_id
      where p.user_id = auth.uid()
    )
  );
create policy "Users can create journey steps"
  on journey_steps for insert with check (
    journey_id in (
      select j.id from journeys j
      join projects p on p.id = j.project_id
      where p.user_id = auth.uid()
    )
  );
create policy "Users can update journey steps"
  on journey_steps for update using (
    journey_id in (
      select j.id from journeys j
      join projects p on p.id = j.project_id
      where p.user_id = auth.uid()
    )
  );
create policy "Users can delete journey steps"
  on journey_steps for delete using (
    journey_id in (
      select j.id from journeys j
      join projects p on p.id = j.project_id
      where p.user_id = auth.uid()
    )
  );

-- Audits: accessible via project ownership
create policy "Users can view project audits"
  on audits for select using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can create project audits"
  on audits for insert with check (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can update project audits"
  on audits for update using (
    project_id in (select id from projects where user_id = auth.uid())
  );

-- Findings: accessible via audit -> project ownership
create policy "Users can view audit findings"
  on findings for select using (
    audit_id in (
      select a.id from audits a
      join projects p on p.id = a.project_id
      where p.user_id = auth.uid()
    )
  );
create policy "Users can create audit findings"
  on findings for insert with check (
    audit_id in (
      select a.id from audits a
      join projects p on p.id = a.project_id
      where p.user_id = auth.uid()
    )
  );

-- Integrations: accessible via project ownership
create policy "Users can view project integrations"
  on integrations for select using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can create project integrations"
  on integrations for insert with check (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can update project integrations"
  on integrations for update using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can delete project integrations"
  on integrations for delete using (
    project_id in (select id from projects where user_id = auth.uid())
  );

-- LLM keys: users can only access their own keys
create policy "Users can view own keys"
  on llm_keys for select using (auth.uid() = user_id);
create policy "Users can create own keys"
  on llm_keys for insert with check (auth.uid() = user_id);
create policy "Users can update own keys"
  on llm_keys for update using (auth.uid() = user_id);
create policy "Users can delete own keys"
  on llm_keys for delete using (auth.uid() = user_id);

-- ============================================
-- TRIGGERS: auto-create profile on signup
-- ============================================

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================
-- TRIGGERS: auto-update updated_at
-- ============================================

create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at before update on profiles
  for each row execute procedure public.update_updated_at();
create trigger projects_updated_at before update on projects
  for each row execute procedure public.update_updated_at();
create trigger journeys_updated_at before update on journeys
  for each row execute procedure public.update_updated_at();
create trigger integrations_updated_at before update on integrations
  for each row execute procedure public.update_updated_at();
create trigger llm_keys_updated_at before update on llm_keys
  for each row execute procedure public.update_updated_at();
