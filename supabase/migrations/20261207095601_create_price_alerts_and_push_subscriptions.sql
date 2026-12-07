create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists public.price_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (char_length(symbol) between 2 and 20),
  coin_id text,
  alert_type text not null check (alert_type in ('target_price','percent_change')),
  direction text not null check (direction in ('above','below','up','down')),
  target_value numeric(30,12) not null check (target_value > 0),
  window_minutes integer,
  repeat_mode text not null default 'once' check (repeat_mode in ('once','repeat')),
  is_active boolean not null default true,
  last_condition_met boolean not null default false,
  last_triggered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint price_alerts_window_check check (
    (alert_type = 'target_price' and window_minutes is null and direction in ('above','below'))
    or
    (alert_type = 'percent_change' and window_minutes in (10,60,240,1440) and direction in ('up','down'))
  )
);
create index if not exists price_alerts_active_idx on public.price_alerts (is_active, symbol) where is_active = true;
create index if not exists price_alerts_user_idx on public.price_alerts (user_id, created_at desc);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  user_agent text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
create index if not exists push_subscriptions_user_active_idx on public.push_subscriptions (user_id) where is_active = true;

create table if not exists public.alert_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_id uuid references public.price_alerts(id) on delete set null,
  symbol text not null,
  alert_type text not null,
  direction text not null,
  target_value numeric(30,12) not null,
  observed_price numeric(30,12) not null,
  observed_change_percent numeric(12,6),
  delivery_status text not null default 'pending' check (delivery_status in ('pending','sent','failed')),
  delivery_error text,
  triggered_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists alert_history_user_idx on public.alert_history (user_id, triggered_at desc);
create index if not exists alert_history_pending_idx on public.alert_history (delivery_status, triggered_at) where delivery_status in ('pending','failed');

alter table public.price_alerts enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.alert_history enable row level security;

drop policy if exists "Users manage own price alerts" on public.price_alerts;
create policy "Users manage own price alerts" on public.price_alerts for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users read own alert history" on public.alert_history;
create policy "Users read own alert history" on public.alert_history for select to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.price_alerts to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select on public.alert_history to authenticated;
revoke all on public.price_alerts, public.push_subscriptions, public.alert_history from anon;