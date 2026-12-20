-- Nationwide listings can share an employer's office association for city
-- browsing. That association is never evidence of proximity to the office.
set lock_timeout='2s';
do $$
declare
 body text:=pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 anchor text:='where jo.job_id=j.id and (not coalesce((p_options->>''located_only'')::boolean,false) or o.location_precision<>''city'')';
begin
 if strpos(body,anchor)=0 then raise exception 'Unexpected location filter'; end if;
 execute replace(body,anchor,$scope$where jo.job_id=j.id
   and (not coalesce((p_options->>'located_only')::boolean,false)
        or (j.location_scope='city' and o.location_precision<>'city'))$scope$);

 -- Filter before choosing the newest representative and computing each
 -- marker count. Preserve the full eligible total for the companion list.
 body:=pg_get_functiondef('public.ezjobs_map(jsonb)'::regprocedure);
 anchor:='from eligible e join ezjobs.job_offices jo on jo.job_id=e.id';
 if strpos(body,anchor)=0 then raise exception 'Unexpected marker query'; end if;
 execute replace(body,anchor,$scope$from eligible e
   join ezjobs.jobs j on j.id=e.id and j.location_scope='city'
   join ezjobs.job_offices jo on jo.job_id=e.id$scope$);
end $$;
