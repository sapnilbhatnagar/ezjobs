-- Extend only operator-reviewed, unpinned registrations. Custom Teamtailor
-- hosts are deliberately excluded from this path. Keep existing grants.
set lock_timeout='2s';
do $$
declare
 body text := pg_get_functiondef('ezjobs.queue_reviewed_coverage(jsonb)'::regprocedure);
 anchor text := $rule$when 'greenhouse' then r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'$rule$;
begin
 if strpos(body,anchor)=0 or strpos(body,'regions jsonb')=0 then
   raise exception 'Unexpected regional registration rules';
 end if;
 execute replace(body,anchor,anchor||$rules$
   when 'workable' then r.regions is not null and r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
   when 'teamtailor' then r.regions is not null and r.slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'$rules$);
end $$;
