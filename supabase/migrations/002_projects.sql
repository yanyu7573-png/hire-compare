create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  description text,
  job_description text,
  jd_parsed jsonb,
  dimension_weights jsonb not null default '{
    "education": 15,
    "experience": 25,
    "skills": 20,
    "projects": 15,
    "salary": 5,
    "culture_fit": 10,
    "certifications": 5,
    "languages": 5
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "Users can CRUD own projects" on public.projects
  for all using (auth.uid() = user_id);

create index idx_projects_user_id on public.projects(user_id);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.update_updated_at();
