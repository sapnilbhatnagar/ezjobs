-- Production first builds this exact index CONCURRENTLY outside the migration
-- transaction. On an empty install the ordinary transactional build suffices.
-- The literal is a lower bound for index storage, never a freshness rule.
-- Move it forward only in a new migration with a matching query predicate.
create index if not exists jobs_search_recent on ezjobs.jobs using gin(search_document)
 where status='open' and not is_illustrative
 and published_at >= timestamptz '2026-11-27 00:00:00+00';

do $$
declare
 body text := pg_get_functiondef('ezjobs._eligible(jsonb)'::regprocedure);
 old_clause text := $old$j.id in (
   select k.id from ezjobs.jobs k where k.search_document @@ tsq offset 0
 )$old$;
 new_clause text := $new$case
   -- The company sheet may request older roles. Restrict that scan to
   -- the company, retaining phrase positions and the original vector.
   when every_age or now()-interval '21 days' < timestamptz '2026-11-27 00:00:00+00'
   then j.search_document @@ tsq
   else j.id in (
     select k.id from ezjobs.jobs k
     where k.status='open' and not k.is_illustrative
       and k.published_at >= timestamptz '2026-11-27 00:00:00+00'
       and k.search_document @@ tsq offset 0
   )
 end$new$;
begin
 if not exists (
   select 1 from pg_index i join pg_class c on c.oid=i.indexrelid join pg_am a on a.oid=c.relam
   where i.indexrelid='ezjobs.jobs_search_recent'::regclass and i.indrelid='ezjobs.jobs'::regclass
     and i.indisvalid and i.indisready and a.amname='gin'
     and pg_get_indexdef(i.indexrelid,1,true)='search_document'
 ) then raise exception 'Invalid replacement keyword index'; end if;
 if strpos(body,old_clause)=0 then raise exception 'Unexpected keyword search definition'; end if;
 execute replace(body,old_clause,new_clause);
end $$;
