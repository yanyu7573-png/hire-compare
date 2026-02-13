create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade not null,
  name text not null,
  candidate_ids uuid[] not null default '{}',
  weights_snapshot jsonb not null,
  results_snapshot jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.comparisons enable row level security;

create policy "Users can CRUD own comparisons" on public.comparisons
  for all using (
    exists (
      select 1 from public.projects
      where projects.id = comparisons.project_id
      and projects.user_id = auth.uid()
    )
  );

create index idx_comparisons_project_id on public.comparisons(project_id);
