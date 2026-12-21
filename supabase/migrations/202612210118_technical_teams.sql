-- Only current employer listings. Preserve dates, descriptions, saves and
-- feed fingerprints. SourceWorker applies the rules to subsequent snapshots.
set lock_timeout='2s';
with changes as materialized (
 select id,team,case
  when title ~* $re$^(?=.*(?:security|infrastructure|analytics))(?=.*\yaccount (?:executive|manager)s?\y)$re$ then 'Operations'
  when title ~* $re$^(?=.*machine learning)(?=.*\yproduct (?:managers?|management)\y)$re$ then 'Product'
  when title ~* $re$\y(?:machine learning (?:research|scientist)|(?:applied|research) scientist.*machine learning|head of machine learning|(?:software|quantitative|full[ -]?stack|front[ -]?end|back[ -]?end|python|java|low code|web|android|ios|mobile|salesforce) developers?|data (?:analysts?|architects?)|platform architects?|member of technical staff)\y$re$ then 'Engineering'
 end as target
 from ezjobs.jobs
 where status='open' and not is_illustrative and source_board is not null
   and published_at >= now()-interval '45 days'
)
update ezjobs.jobs j set team=c.target
 from changes c where j.id=c.id and c.target is not null and j.team<>c.target;
