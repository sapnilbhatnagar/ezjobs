-- Failed weekly loads used to accumulate until a complete replacement arrived.
-- Only the published and currently loading generation have readers.
delete from ezjobs.sponsor_register r using ezjobs.sponsor_register_meta m
where m.only_row and r.generation > m.generation and r.generation < m.next_generation;

create or replace function public.ezjobs_sponsor_begin() returns integer
language plpgsql security definer set search_path='' as $$
declare g integer; live integer;
begin
 update ezjobs.sponsor_register_meta set next_generation=greatest(generation,next_generation)+1
 where only_row returning next_generation,generation into g,live;
 delete from ezjobs.sponsor_register where generation>live and generation<g;
 return g;
end $$;
