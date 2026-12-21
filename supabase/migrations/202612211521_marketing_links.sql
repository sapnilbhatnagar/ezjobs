-- PostgreSQL limits regex repetition bounds to 255. Check length separately.
alter table ezjobs.marketing_queue
 drop constraint marketing_queue_destination_check,
 drop constraint marketing_queue_evidence_check,
 drop constraint marketing_queue_result_check,
 add check (destination ~ '^https://[^[:space:]]+$' and length(destination) between 11 and 458),
 add check (evidence ~ '^https://[^[:space:]]+$' and length(evidence) between 11 and 458),
 add check (result ~ '^https://[^[:space:]]+$' and length(result) between 11 and 508);
