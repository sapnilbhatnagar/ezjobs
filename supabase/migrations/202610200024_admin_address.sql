-- Administrator addresses (user request 20 October 2026): sapnil.bhatnagar@gmail.com joins
-- sapnilbhatnagar07@gmail.com and ankita.awasthi11@gmail.com. Gmail ignores dots but Supabase
-- treats each spelling as its own account, so each address is listed exactly as it signs up.
insert into ezjobs.admins (email) values ('sapnil.bhatnagar@gmail.com'), ('sapnilbhatnagar07@gmail.com'), ('ankita.awasthi11@gmail.com')
on conflict do nothing;
