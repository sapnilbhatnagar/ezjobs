-- Aggregate only. Count each eligible job once across all UK offices.
with roles as (
  select distinct j.id, j.company_id, j.workplace
  from ezjobs._eligible('{"city":"country:GB","posted_days":7}') e
  join ezjobs.jobs j on j.id=e.id
)
select now() at time zone 'UTC' as captured_utc,
  count(*) as roles, count(distinct company_id) as employers,
  count(*) filter (where workplace='Remote') as remote,
  count(*) filter (where workplace='Hybrid') as hybrid,
  count(*) filter (where workplace='On-site') as onsite,
  count(*) filter (where workplace='Not stated') as unclassified
from roles;
