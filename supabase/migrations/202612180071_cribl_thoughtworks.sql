-- cribl.io/careers uses Ashby 93226790-dcd0-4630-98ca-1c079e437a36.
-- Thoughtworks /rest/careersv2/jobs matched 52 Ashby posting IDs.
set lock_timeout='2s';
do $$
declare board text; careers text;
begin
 foreach board in array array['cribl','thoughtworks'] loop
   if not exists(select from ezjobs.sources where id='greenhouse:'||board) then continue; end if;
   if exists(select from ezjobs.sources where provider='ashby' and lower(slug)=board)
     then raise exception 'Already registered %',board; end if;
   update ezjobs.sources set provider='ashby',feed_hash=null,feed_etag=null,
     next_poll_at=now(),lease_token=null,lease_expires_at=null
     where id='greenhouse:'||board and company_id='greenhouse-'||board
       and enabled and provider='greenhouse' and slug=board
       and (lease_token is null or lease_expires_at<now());
   if not found then raise exception 'Unexpected or leased source %',board; end if;
   careers:=case board when 'cribl' then 'https://cribl.io/careers/'
      else 'https://www.thoughtworks.com/careers/jobs' end;
   update ezjobs.companies set careers_url=careers,website=careers
     where id='greenhouse-'||board and website='https://job-boards.greenhouse.io/'||board;
 end loop;
end $$;
