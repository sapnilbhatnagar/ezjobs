-- The sweep already knows how large a board is. Without it a new board counts as an average one,
-- and a pass packed with large first reads can run out of memory in the collector.
do $$
declare body text:=pg_get_functiondef('ezjobs.intake_boards(jsonb)'::regprocedure);
 a1 text:='locations jsonb,regions jsonb)';
 a2 text:='identity_status,next_poll_at,reviewed_regions)';
 a3 text:=$a$'curated',now(),r.regions)$a$;
begin
 if strpos(body,a1)=0 or strpos(body,a2)=0 or strpos(body,a3)=0 then raise exception 'Unknown intake'; end if;
 body:=replace(body,a1,'locations jsonb,regions jsonb,total integer)');
 body:=replace(body,a2,'identity_status,next_poll_at,reviewed_regions,board_total)');
 execute replace(body,a3,$b$'curated',now(),r.regions,case when r.total between 1 and 100000 then r.total end)$b$);
end $$;
