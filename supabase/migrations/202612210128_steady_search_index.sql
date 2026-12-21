-- The default write buffer holds new postings unsorted, and every search scans it until it is
-- flushed. Writing entries directly costs the collector a little and keeps search times steady.
alter index ezjobs.jobs_keywords set (fastupdate=off);
select gin_clean_pending_list('ezjobs.jobs_keywords'::regclass);
