-- Phase 3: Product Brain + Knowledge Graph
-- ============================================

-- Add product summary to projects
alter table projects add column if not exists product_summary text;

-- ============================================
-- CRAWL JOBS (track crawl status/progress)
-- ============================================

create type crawl_status as enum ('pending', 'running', 'completed', 'failed');

create table crawl_jobs (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  status crawl_status default 'pending',
  pages_found integer default 0,
  pages_crawled integer default 0,
  error text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now() not null
);

create index idx_crawl_jobs_project on crawl_jobs(project_id);
create index idx_crawl_jobs_status on crawl_jobs(status);

-- RLS for crawl_jobs
alter table crawl_jobs enable row level security;

create policy "Users can view project crawl jobs"
  on crawl_jobs for select using (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can create project crawl jobs"
  on crawl_jobs for insert with check (
    project_id in (select id from projects where user_id = auth.uid())
  );
create policy "Users can update project crawl jobs"
  on crawl_jobs for update using (
    project_id in (select id from projects where user_id = auth.uid())
  );
