-- The default threshold exceeded the entire expansion from 2 to 24
-- enabled cities. These small lookup tables change infrequently.
set lock_timeout='2s';
alter table ezjobs.cities set (autovacuum_analyze_threshold=2, autovacuum_analyze_scale_factor=0);
alter table ezjobs.countries set (autovacuum_analyze_threshold=2, autovacuum_analyze_scale_factor=0);
analyze ezjobs.cities, ezjobs.countries;
