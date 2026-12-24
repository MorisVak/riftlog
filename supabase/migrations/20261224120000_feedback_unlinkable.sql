-- Keep feedback anonymous in practice, not only by design.
--
-- feedback has no user column, but submit_feedback wrote the rate-limit log
-- (feedback_submissions: user + time) in the same transaction, so both rows
-- carried the exact same now(). Anyone with database access could match them
-- until the log was purged, and that only happened on the next submission.
--
--   1. Feedback stores only its day (noon UTC), never the exact time.
--   2. The log is purged every hour, not just when someone sends feedback.

alter table public.feedback
  alter column created_at
  set default (date_trunc('day', now() at time zone 'utc') + interval '12 hours')
    at time zone 'utc';

update public.feedback
  set created_at =
    (date_trunc('day', created_at at time zone 'utc') + interval '12 hours')
      at time zone 'utc';

delete from public.feedback_submissions
  where created_at < now() - interval '24 hours';

create extension if not exists pg_cron;

select cron.schedule(
  'purge-feedback-submissions',
  '17 * * * *',
  $$delete from public.feedback_submissions
      where created_at < now() - interval '24 hours'$$
);
