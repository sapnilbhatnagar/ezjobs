-- TrueLayer and Apollo moved their careers pages to Ashby. Keep the source
-- and office identities stable so saved roles and employer approvals persist.
do $$
declare changed integer; candidates integer;
begin
 if exists(select 1 from ezjobs.sources where enabled and provider='ashby' and slug in ('truelayer','apollo')) then
   raise exception 'Replacement Ashby source already exists';
 end if;
 select count(*) into candidates from ezjobs.sources
 where id in ('greenhouse:truelayer','greenhouse:apolloio') and provider='greenhouse';
 if candidates not in (0,2) then raise exception 'Expected both verified source records, found %',candidates; end if;
 update ezjobs.sources set provider='ashby',slug=case id
   when 'greenhouse:truelayer' then 'truelayer'
   when 'greenhouse:apolloio' then 'apollo'
 end,feed_hash=null,feed_etag=null,last_error=null,fail_streak=0,
   next_poll_at=now(),lease_token=null,lease_expires_at=null
 where enabled and id in ('greenhouse:truelayer','greenhouse:apolloio')
   and provider='greenhouse' and slug in ('truelayer','apolloio');
 get diagnostics changed=row_count;
 if changed<>candidates then raise exception 'Updated % of % verified feeds',changed,candidates; end if;
end $$;
