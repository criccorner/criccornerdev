-- v36: report and block (App Store rule for apps with chat / user-listed content).
-- Run once in Supabase after v32_chat.sql: SQL Editor -> New query -> paste -> Run.

-- People you have blocked. You never see their messages, and they can't message you.
create table if not exists public.user_blocks (
  blocker uuid not null default auth.uid() references auth.users(id) on delete cascade,
  blocked uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
alter table public.user_blocks enable row level security;
drop policy if exists blocks_select on public.user_blocks;
drop policy if exists blocks_insert on public.user_blocks;
drop policy if exists blocks_delete on public.user_blocks;
create policy blocks_select on public.user_blocks for select to authenticated using (blocker = auth.uid());
create policy blocks_insert on public.user_blocks for insert to authenticated with check (blocker = auth.uid());
create policy blocks_delete on public.user_blocks for delete to authenticated using (blocker = auth.uid());
grant select, insert, delete on public.user_blocks to authenticated;

-- Reports of a chat message / person or a marketplace listing, for the admin to review.
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('chat', 'marketplace')),
  target_id text not null,            -- listing id, or the other person's user id for chat
  target_user uuid,                   -- the person being reported, if known
  reason text not null check (char_length(reason) between 1 and 80),
  details text check (details is null or char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'handled')),
  created_at timestamptz not null default now()
);
alter table public.content_reports enable row level security;
drop policy if exists reports_select on public.content_reports;
drop policy if exists reports_insert on public.content_reports;
drop policy if exists reports_update on public.content_reports;
create policy reports_select on public.content_reports for select to authenticated using (reporter = auth.uid() or public.is_admin());
create policy reports_insert on public.content_reports for insert to authenticated with check (reporter = auth.uid() and public.is_active());
create policy reports_update on public.content_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.content_reports to authenticated;

-- Admin only: when reporting chat, the report keeps the last messages so the admin can see what was said.
alter table public.content_reports add column if not exists context text;

-- Nobody can send a message to someone who has blocked them. (A function, because the sender can't see other people's
-- block rows through row-level security.)
create or replace function public.is_blocked_by(p_blocker uuid, p_blocked uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks where blocker = p_blocker and blocked = p_blocked)
$$;
revoke all on function public.is_blocked_by(uuid, uuid) from public;
grant execute on function public.is_blocked_by(uuid, uuid) to authenticated;

drop policy if exists chat_insert on public.chat_messages;
create policy chat_insert on public.chat_messages for insert to authenticated
  with check (public.is_active() and sender = auth.uid() and not public.is_blocked_by(recipient, auth.uid()));
