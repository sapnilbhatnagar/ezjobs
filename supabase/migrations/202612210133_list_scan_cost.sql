-- With fresh statistics the planner walked an index over nearly the whole jobs table, touching
-- 40,641 pages where one pass needs 3,063. The server has little memory and swaps, so pages
-- touched matter more than the estimate suggests. Twelve public queries return the same results
-- and touch 56% fewer pages in total.
alter function ezjobs._eligible(jsonb) set random_page_cost=4;
