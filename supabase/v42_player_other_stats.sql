-- v42: let people see a registered player's Other Stats (read-only) on that player's profile.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
-- The other_stats table itself stays private to its owner (nobody can read or change another person's rows directly).
-- This function answers for a player entry only when it belongs to a real account: a confirmed email, or the mobile number on
-- a CricCorner profile. A Quick Match placeholder has neither, so it returns nothing. Only the numbers are returned.
create or replace function public.player_other_stats(p_player text)
returns table (id uuid, category text, source text, kind text, stats jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
declare
  d public.docs%rowtype;
  acct uuid;
begin
  if auth.uid() is null or not public.is_active() then return; end if;
  select x.* into d from public.docs x where x.kind = 'players' and x.id = p_player and not x.deleted;
  if not found then return; end if;

  select u.id into acct
  from auth.users u
  join public.profiles p on p.id = u.id
  where not p.blocked
    and (
      (coalesce(d.data->>'email', '') <> '' and u.email_confirmed_at is not null
         and lower(u.email) = lower(trim(d.data->>'email')))
      or
      (length(regexp_replace(coalesce(d.data->>'phone', ''), '\D', '', 'g')) >= 8
         and right(regexp_replace(coalesce(p.phone, ''), '\D', '', 'g'), 9)
           = right(regexp_replace(d.data->>'phone', '\D', '', 'g'), 9))
    )
  order by u.created_at
  limit 1;
  if acct is null then return; end if;

  return query
    select o.id, o.category, o.source, o.kind, o.stats, o.created_at
    from public.other_stats o
    where o.owner = acct
    order by o.created_at desc
    limit 100;
end $$;
revoke all on function public.player_other_stats(text) from public, anon;
grant execute on function public.player_other_stats(text) to authenticated;
