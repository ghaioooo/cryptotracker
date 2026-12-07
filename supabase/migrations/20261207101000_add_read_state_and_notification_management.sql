alter table public.alert_history add column if not exists is_read boolean not null default false;
drop policy if exists "Users read own alert history" on public.alert_history;
drop policy if exists "Users manage own alert history" on public.alert_history;
create policy "Users manage own alert history" on public.alert_history for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, update, delete on public.alert_history to authenticated;
revoke insert on public.alert_history from authenticated, anon;