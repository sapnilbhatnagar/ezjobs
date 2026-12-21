-- SmartRecruiters lists never carry advert text. A role under a reviewed place is accepted without
-- it, as city roles from the same lists already are, and the collector attaches the text after.
-- Every other hiring system, and any place not reviewed, still needs a full description.
do $$
declare body text:=pg_get_functiondef('public.ezjobs_reconcile_source'::regproc);
 anchor text:=$a$or length(btrim(coalesce(j->>'description','')))<200$a$;
begin
 if strpos(body,anchor)=0 or strpos(body,'smartrecruiters'' and coalesce')>0 then raise exception 'Unknown reconcile'; end if;
 execute replace(body,anchor,$b$or (length(btrim(coalesce(j->>'description','')))<200
        and not (s.provider='smartrecruiters' and coalesce(j->>'description','')='' and s.reviewed_regions ? (j->>'location_label')))$b$);
end $$;
