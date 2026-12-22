BEGIN;

-- Enable PostgreSQL job scheduling.
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Remove expired authentication rate limit records
-- every 15 minutes using the existing cleanup function.
SELECT cron.schedule(
  'rosvena-auth-rate-limit-cleanup',
  '*/15 * * * *',
  'SELECT public.cleanup_auth_rate_limits();'
);

COMMIT;
