-- Let reviewed SmartRecruiters employers register in volume, like the other hiring systems.
do $$
declare body text:=pg_get_functiondef('ezjobs.intake_boards(jsonb)'::regprocedure);
 anchor text:=$a$when 'workable' then r.slug$a$;
begin
 if strpos(body,anchor)=0 or strpos(body,'smartrecruiters')>0 then raise exception 'Unknown intake'; end if;
 execute replace(body,anchor,$b$when 'smartrecruiters' then r.slug ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$'
     when 'workable' then r.slug$b$);
end $$;
