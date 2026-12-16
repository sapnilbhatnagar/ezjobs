-- Locations reviewed 16 December. Enforce launch thresholds again at publication.
with ready as (
 select o.city_id
 from ezjobs.offices o join ezjobs.job_offices jo on jo.office_id=o.id
 join ezjobs.jobs j on j.id=jo.job_id
 where o.city_id in ('paris','toronto','singapore','sydney','tokyo')
 and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days'
 and j.fetched_at>=now()-interval '3 days'
 and not exists(select 1 from ezjobs.sources s where s.provider=j.source_provider and s.slug=j.source_board and not s.enabled)
 group by o.city_id having count(distinct j.id)>=30 and count(distinct j.company_id)>=10
)
update ezjobs.cities set enabled=true where id in (select city_id from ready);
update ezjobs.countries co set enabled=true where co.code in ('CA','FR','SG','AU','JP')
 and exists(select 1 from ezjobs.cities c where c.country_code=co.code and c.enabled);
