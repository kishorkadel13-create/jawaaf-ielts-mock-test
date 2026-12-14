-- Run only after the Listening timeline migration is applied and these two
-- Supabase Vault secrets have been added:
--   jawaaf_app_url      = https://<production-domain>
--   jawaaf_cron_secret  = same random value as backend CRON_SECRET
--
-- Keep the secret out of this file/source control. pg_cron/pg_net must be
-- enabled for the Supabase project before this schedule can be installed.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'jawaaf-listening-attempt-finalizer',
  '* * * * *',
  $$
    SELECT net.http_get(
      url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'jawaaf_app_url') || '/api/cron/listening-finalize',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'jawaaf_cron_secret')
      ),
      timeout_milliseconds := 10000
    );
  $$
);
