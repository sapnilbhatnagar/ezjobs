-- Keep the bounded 12,000-row Directory sorts in memory on this project.
-- Use native text arrays for locations. json_build_array supplies the JSON
-- conversion, avoiding a jsonb allocation for every role in every snapshot.
set lock_timeout = '2s';
do $$
declare
 body text:=pg_get_functiondef('public.ezjobs_directory_rows(timestamptz,timestamptz,text)'::regprocedure);
begin
 if strpos(body,'jsonb_agg(distinct o.city_id order by o.city_id)')=0
    or strpos(body,'coalesce(l.cities,''[]''::jsonb)')=0 or strpos(body,'limit 12000')=0
    or strpos(body,'j.professional_role')=0 then raise exception 'Unexpected directory function'; end if;
 body:=replace(body,'jsonb_agg(distinct o.city_id order by o.city_id)','array_agg(distinct o.city_id order by o.city_id)');
 execute replace(body,'coalesce(l.cities,''[]''::jsonb)','coalesce(l.cities,''{}''::text[])');
end $$;
alter function public.ezjobs_directory_rows(timestamptz,timestamptz,text) set work_mem='4MB';
