-- Run this once after adding ALERT_CRON_SECRET to the process-price-alerts Edge Function secrets.
-- The secret itself is stored encrypted in Supabase Vault under the name alert_cron_secret.
select cron.unschedule(jobid) from cron.job where jobname = 'cryptotracker-price-alerts';

select cron.schedule(
  'cryptotracker-price-alerts',
  '10 seconds',
  $job$
    select net.http_post(
      url := 'https://txmrneuzhytialdosrzq.supabase.co/functions/v1/process-price-alerts',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-alert-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'alert_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 8000
    );
  $job$
);