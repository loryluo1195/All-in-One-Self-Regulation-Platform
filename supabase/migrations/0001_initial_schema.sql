-- Initial schema for 一体化日程自律管理.
-- The app uses its own Express auth layer, so backend code should connect with
-- SUPABASE_SERVICE_ROLE_KEY. Row Level Security stays enabled and no public
-- anon policies are created.

create table if not exists public.users (
  id text primary key,
  username text unique not null,
  salt text not null,
  hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.planners (
  user_id text primary key references public.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists planners_updated_at_idx
  on public.planners(updated_at desc);

alter table public.users enable row level security;
alter table public.planners enable row level security;
