alter table public.alert_history
  add column if not exists delivery_attempts integer not null default 0,
  add column if not exists next_attempt_at timestamptz not null default now();
create index if not exists alert_history_retry_idx
  on public.alert_history (next_attempt_at, triggered_at)
  where delivery_status in ('pending','failed') and delivery_attempts < 5;