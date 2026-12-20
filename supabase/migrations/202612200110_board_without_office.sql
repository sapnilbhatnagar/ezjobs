-- The existing operator registration transaction already verifies company
-- identity, source URL, available storage and scheduler reserve. A new board
-- may have reviewed country labels in place of city links. No HTTP grant.
set lock_timeout='2s';
do $$
declare body text:=pg_get_functiondef('ezjobs.queue_reviewed_coverage(jsonb)'::regprocedure);
begin
 if strpos(body,'stage boolean,locations jsonb)')=0 or
    strpos(body,'jsonb_array_length(r.locations) not between 1 and 40')=0 or
    strpos(body,'elsif not src.enabled')=0 or strpos(body,'changed:=false;')=0 then
  raise exception 'Unexpected coverage registration';
 end if;
 body:=replace(body,'stage boolean,locations jsonb)','stage boolean,locations jsonb,regions jsonb)');
 body:=replace(body,'jsonb_array_length(r.locations) not between 1 and 40',$validation$
   (case when r.regions is null then jsonb_array_length(r.locations) not between 1 and 40
    else r.create_board is not true or r.stage is true or r.locations<>'[]'::jsonb
      or jsonb_typeof(r.regions)<>'object' or r.regions='{}'::jsonb
      or octet_length(r.regions::text)>30000
      or exists(select from jsonb_each_text(r.regions) e where length(btrim(e.key)) not between 1 and 500
        or not exists(select from ezjobs.countries k where k.code=e.value and k.enabled))
   end)$validation$);
 body:=replace(body,'elsif not src.enabled','elsif r.regions is not null or not src.enabled');
 body:=replace(body,'changed:=false;',$registration$
   changed:=r.regions is not null;
   if changed then
     update ezjobs.sources set reviewed_regions=r.regions where id=src.id;
   end if;$registration$);
 execute body;
end $$;
