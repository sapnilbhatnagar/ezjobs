-- The adapter represents a Lever EU tenant as eu/token. Keep literal slashes
-- out of all other board tokens and keep the public portal in the right region.
do $$
declare
 body text:=pg_get_functiondef('ezjobs.board_url(text,text)'::regprocedure);
 anchor text:=$url$when 'lever' then 'https://jobs.lever.co/'||p_slug$url$;
begin
 if strpos(body,anchor)=0 then raise exception 'Unexpected portal URL function'; end if;
 execute replace(body,anchor,$url$when 'lever' then case when p_slug like 'eu/%'
   then 'https://jobs.eu.lever.co/'||substr(p_slug,4) else 'https://jobs.lever.co/'||p_slug end$url$);
 body:=pg_get_functiondef('ezjobs.queue_reviewed_coverage(jsonb)'::regprocedure);
 anchor:=$rule$r.provider not in ('greenhouse','ashby','lever') or r.slug !~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,119}$'$rule$;
 if strpos(body,anchor)=0 then raise exception 'Unexpected board validation'; end if;
 execute replace(body,anchor,$rule$r.company is null or r.slug is null or not (case r.provider
   when 'lever' then r.slug ~ '^(eu/)?[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
   when 'ashby' then length(r.slug)<=120 and r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]*([.][A-Za-z0-9_-]+)*$'
   when 'greenhouse' then r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
   else false end)$rule$);
end $$;
