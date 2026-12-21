-- Link existing employers of any hiring system to a city that is about to open. New employers
-- still need an open place, and ezjobs.review_market keeps the 30 role and 10 employer rule.
do $$
declare body text:=pg_get_functiondef('ezjobs.intake_boards(jsonb)'::regprocedure);
 shape text:='regions jsonb,total integer)';
 place text:='where c.id=l.city and c.enabled and k.enabled';
 fresh text:='if r.company !~ ''^[a-z0-9-]{2,80}$''';
begin
 if strpos(body,shape)=0 or strpos(body,place)=0 or strpos(body,fresh)=0 or strpos(body,'r.stage')>0 then raise exception 'Unknown intake'; end if;
 body:=replace(body,shape,'regions jsonb,total integer,stage boolean)');
 body:=replace(body,place,'where c.id=l.city and (c.enabled or r.stage is true) and k.enabled');
 execute replace(body,fresh,'if r.stage is true then why:=''board not registered''; els'||fresh);
end $$;
