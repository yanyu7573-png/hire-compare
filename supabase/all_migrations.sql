create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  avatar_url text,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'basic', 'pro', 'enterprise')),
  stripe_customer_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  name text not null,
  description text,
  job_description text,
  jd_parsed jsonb,
  dimension_weights jsonb not null default '{"education":15,"experience":25,"skills":20,"projects":15,"salary":5,"culture_fit":10,"certifications":5,"languages":5}',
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
  highlights text[] default array[]::text[],
  research_data jsonb,
  status text not null default 'uploading' check (status in ('uploading', 'parsing', 'scoring', 'ready', 'error')),
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.candidates enable row level security;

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

create table public.comparisons (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete cascade not null,
  name text not null,
  candidate_ids uuid[] not null default array[]::uuid[],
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

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade not null unique,
  stripe_subscription_id text unique not null,
  plan_tier text not null check (plan_tier in ('basic', 'pro', 'enterprise')),
  status text not null default 'active' check (status in ('active', 'canceled', 'past_due', 'trialing')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "Users can view own subscriptions" on public.subscriptions
  for select using (auth.uid() = user_id);

create index idx_subscriptions_user_id on public.subscriptions(user_id);

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.update_updated_at();

insert into storage.buckets (id, name, public)
values ('resumes', 'resumes', false);

create policy "Users can upload resumes" on storage.objects
  for insert with check (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can read own resumes" on storage.objects
  for select using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "Users can delete own resumes" on storage.objects
  for delete using (bucket_id = 'resumes' and auth.uid()::text = (storage.foldername(name))[1]);
