-- Verified at careers.zable.com/jobs, speechmatics.com/company/careers/roles
-- and the Ashby router on www.getyourguide.careers, 18 December.
set lock_timeout='2s';
do $$
declare r record;
begin
 for r in select * from (values
   ('ashby:lendable','lendable-com','zable','https://careers.zable.com/jobs'),
   ('greenhouse:speechmatics','greenhouse-speechmatics','speechmatics','https://www.speechmatics.com/company/careers/roles'),
   ('greenhouse:getyourguide','greenhouse-getyourguide','getyourguide','https://www.getyourguide.careers/')
 ) v(source_id,company,board,careers)
 loop
   if not exists(select from ezjobs.sources where id=r.source_id) then continue; end if;
   if exists(select from ezjobs.sources where provider='ashby' and lower(slug)=r.board)
     then raise exception 'Board already registered %',r.board; end if;
   update ezjobs.sources set provider='ashby',slug=r.board,feed_hash=null,feed_etag=null,
     next_poll_at=now(),lease_token=null,lease_expires_at=null
   where id=r.source_id and company_id=r.company and enabled
     and provider||':'||slug=r.source_id and (lease_token is null or lease_expires_at<now());
   if not found then raise exception 'Unexpected or leased source %',r.source_id; end if;
   update ezjobs.companies set careers_url=r.careers,
     website=case when website like 'https://job-boards.greenhouse.io/%' then r.careers else website end
     where id=r.company;
   if r.board='zable' then
     -- Same Ashby posting UUIDs and stable EzJobs IDs after the rename.
     update ezjobs.jobs set source_board='zable' where company_id=r.company
       and source_provider='ashby' and source_board='lendable';
     update ezjobs.companies set name='Zable',mark='Z',website='https://www.zable.com/'
       where id=r.company and name='Lendable';
   elsif r.board='getyourguide' then
     insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
       select c.id||'-'||r.company,r.company,c.id,c.name,c.lat,c.lng,'city',
         'GetYourGuide job posting city only, office location unconfirmed'
       from ezjobs.cities c where c.id in ('tokyo','berlin','barcelona','paris','new-york')
       on conflict(id) do nothing;
     insert into ezjobs.source_offices(source_id,office_id)
       select r.source_id,o.id from ezjobs.offices o where o.company_id=r.company
         and o.city_id in ('tokyo','berlin','barcelona','paris','new-york')
       on conflict do nothing;
   end if;
 end loop;
end $$;
