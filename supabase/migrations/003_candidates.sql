create table public.candidates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade not null,
  file_name text not null,
  file_url text not null,
  file_type text not null,
  raw_text text,
  parsed_data jsonb,
  ai_scores jsonb,
  ai_score_reasons jsonb,
  ai_summary text,
  highlights text[] default '{}',
  research_data jsonb,
  status text not null default 'uploading' check (status in ('uploading', 'parsing', 'scoring', 'ready', 'error')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.candidates enable row level security;

-- Users can access candidates through their projects
create policy "Users can CRUD own candidates" on public.candidates
  for all using (
    exists (
      select 1 from public.projects
      where projects.id = candidates.project_id
      and projects.user_id = auth.uid()
    )
  );

create index idx_candidates_project_id on public.candidates(project_id);

create trigger candidates_updated_at
  before update on public.candidates
  for each row execute function public.update_updated_at();
