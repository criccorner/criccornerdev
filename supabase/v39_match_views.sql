-- v39: how many different people have looked at a match.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.match_views (
  match_id text not null,
  viewer uuid not null default auth.uid(),
  first_seen timestamptz not null default now(),
  primary key (match_id, viewer)
);
alter table public.match_views enable row level security;
-- Anyone signed in can record their OWN view. Nobody can read the table directly (it says who looked at what);
-- the count comes from the function below.
drop policy if exists match_views_insert on public.match_views;
create policy match_views_insert on public.match_views for insert to authenticated with check (viewer = auth.uid());

create or replace function public.match_view_count(m text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.match_views where match_id = m;
$$;
revoke all on function public.match_view_count(text) from public;
grant execute on function public.match_view_count(text) to authenticated;
