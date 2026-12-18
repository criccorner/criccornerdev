-- v39: "Other Stats" - batting / bowling / fielding / captain numbers a player copies in from another app.
-- Only the NUMBERS are stored (never the screenshot or the file). Private to the person who added them.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.other_stats (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('batting','bowling','fielding','captain')),
  source text not null default 'upload',      -- the name the player gave it, e.g. "CricHeroes"
  kind text not null default 'screenshot' check (kind in ('screenshot','csv','manual')),
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 4000),
  created_at timestamptz not null default now()
);
create index if not exists other_stats_owner_idx on public.other_stats (owner, created_at desc);
alter table public.other_stats enable row level security;

drop policy if exists other_stats_select on public.other_stats;
drop policy if exists other_stats_insert on public.other_stats;
drop policy if exists other_stats_delete on public.other_stats;
create policy other_stats_select on public.other_stats for select to authenticated using (owner = auth.uid());
create policy other_stats_insert on public.other_stats for insert to authenticated with check (owner = auth.uid());
create policy other_stats_delete on public.other_stats for delete to authenticated using (owner = auth.uid());
-- no update policy: to change a row, delete it and add it again
