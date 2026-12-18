-- v40: match view counter, rebuilt. Every time someone opens a scorecard it counts (the same person again too).
-- Replaces the v39 version. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
drop function if exists public.match_view_count(text);
drop table if exists public.match_views;

create table public.match_views (
  id bigint generated always as identity primary key,
  match_id text not null,
  viewer uuid default auth.uid(),
  seen_at timestamptz not null default now()
);
create index match_views_match_idx on public.match_views (match_id);
alter table public.match_views enable row level security;
-- No direct access at all (the table says who looked at what). The app only uses the two functions below.

-- Count one view and return the new total, in a single call.
create or replace function public.record_match_view(m text) returns integer
language plpgsql volatile security definer set search_path = public as $$
begin
  if m is null or length(m) = 0 or length(m) > 80 then return null; end if;
  insert into public.match_views (match_id, viewer) values (m, auth.uid());
  return (select count(*)::int from public.match_views where match_id = m);
end $$;

-- Total without counting a view (anyone, including people who are not signed in).
create or replace function public.match_view_count(m text) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.match_views where match_id = m;
$$;

revoke all on function public.record_match_view(text) from public;
revoke all on function public.match_view_count(text) from public;
grant execute on function public.record_match_view(text) to authenticated;
grant execute on function public.match_view_count(text) to authenticated, anon;
