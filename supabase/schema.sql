-- Run once in Supabase SQL Editor. Only server-side API functions can access this table.
create table if not exists public.app_data (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_data enable row level security;

revoke all on table public.app_data from anon, authenticated;
grant all on table public.app_data to service_role;
