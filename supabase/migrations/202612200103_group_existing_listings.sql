-- Keep inventory inspection out of the ALTER TABLE transaction.
select ezjobs.group_listings(b.source_provider,b.source_board) from (
 select distinct source_provider,source_board from (
   select source_provider,source_board
   from ezjobs.jobs where status='open' and not is_illustrative and professional_role
     and published_at between now()-interval '21 days' and now()
     and fetched_at>=now()-interval '3 days' and location_label<>'' and octet_length(description)>=200
   group by source_provider,source_board,lower(btrim(title)),location_label having count(*)>1
 ) candidates
) b;
