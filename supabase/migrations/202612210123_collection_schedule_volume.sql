-- The request budget is 45 seconds, so three minutes leaves the same safety gap.
select cron.alter_job(jobid,schedule:='*/3 * * * *') from cron.job where jobname='ezjobs-sources';
