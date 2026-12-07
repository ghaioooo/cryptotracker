create or replace function public.claim_price_alert_condition(p_alert_id uuid, p_condition_met boolean)
returns table(triggered boolean, user_id uuid, repeat_mode text)
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_condition_met then
    return query
      update public.price_alerts a
      set last_condition_met = true,
          last_triggered_at = now(),
          is_active = case when a.repeat_mode = 'once' then false else a.is_active end,
          updated_at = now()
      where a.id = p_alert_id and a.is_active = true and a.last_condition_met = false
      returning true, a.user_id, a.repeat_mode;
  else
    update public.price_alerts a
    set last_condition_met = false, updated_at = now()
    where a.id = p_alert_id and a.is_active = true and a.last_condition_met = true;
  end if;
end;
$$;
revoke all on function public.claim_price_alert_condition(uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_price_alert_condition(uuid, boolean) to service_role;