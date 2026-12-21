-- The worldwide list now returns over 23,000 roles. The default estimate of 1,000 made every
-- public view look each role up one at a time: 99,536 page reads for the home list against 8,974
-- when the planner knows the real size. Results are unchanged.
alter function ezjobs._eligible(jsonb) rows 25000;
-- Refreshes the statistics, and makes open connections plan these views again.
analyze ezjobs.jobs;
