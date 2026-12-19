-- Service-only input to the private worldwide index. Never return member data.
create function public.ezjobs_world_registry() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_agg(jsonb_build_object('id',s.id,'company',s.company_id,'name',c.name,
   'provider',s.provider,'slug',s.slug) order by s.board_total desc nulls last,s.id)
 from ezjobs.sources s join ezjobs.companies c on c.id=s.company_id
 where s.enabled and s.slug !~* 'nhs'
$$;
revoke all on function public.ezjobs_world_registry() from public,anon,authenticated;
grant execute on function public.ezjobs_world_registry() to service_role;
