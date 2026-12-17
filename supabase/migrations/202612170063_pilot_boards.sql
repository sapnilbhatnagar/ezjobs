-- CC0 Job Board Directory leads, checked against the employer feeds with the production normaliser.
-- Coordinates from placeInCity, including London's separate layout. These
-- are approximate city markers. Never infer a street address or open a city.
do $$
declare r record; board text; portal text; point text; loc text[]; office text;
begin
 for r in select * from (values
   ('aaru','Aaru','ashby','aaru','new-york,40.738403,-73.967174;san-francisco,37.779891,-122.384005'),
   ('abacum','Abacum','ashby','abacum','new-york,40.752560,-74.007001;toronto,43.660442,-79.400056;barcelona,41.392140,2.170309'),
   ('coursera','Coursera','greenhouse','coursera','san-francisco,37.792417,-122.405144;toronto,43.664795,-79.383972;london,51.499616,-0.093509'),
   ('hackerone','HackerOne','ashby','hackerone','austin,30.271526,-97.763654;boston,42.362493,-71.070904;seattle,47.625309,-122.320475'),
   ('gitlab','GitLab','greenhouse','gitlab','amsterdam,52.355272,4.894958;london,51.533607,-0.127556;new-york,40.734259,-74.009665;sydney,-33.880596,151.217901;toronto,43.638002,-79.389641;paris,48.858917,2.359048;bengaluru,12.987361,77.609923;berlin,52.504749,13.391413;tokyo,35.685259,139.776027;singapore,1.299082,103.859747'),
   ('harness','Harness','greenhouse','harnessinc','san-francisco,37.795044,-122.397502;paris,48.873185,2.358794;bengaluru,12.962370,77.594649'),
   ('karat','Karat','greenhouse','karat','bengaluru,12.983802,77.602137'),
   ('runpod','Runpod','ashby','runpod','new-york,40.751460,-73.976614'),
   ('sentry','Sentry','ashby','sentry','san-francisco,37.792801,-122.396904;new-york,40.747767,-73.995279;toronto,43.644355,-79.391036'),
   ('sourcegraph','Sourcegraph','greenhouse','sourcegraph91','austin,30.271150,-97.730475'),
   ('stackadapt','StackAdapt','greenhouse','stackadapt','new-york,40.729287,-73.989864;toronto,43.641551,-79.399576'),
   ('upstart','Upstart','greenhouse','upstart','new-york,40.739074,-73.995120'),
   ('workato','Workato','greenhouse','workato','singapore,1.309495,103.850652'),
   ('zapier','Zapier','ashby','zapier','bengaluru,12.971778,77.590452'),
   ('discord','Discord','greenhouse','discord','san-francisco,37.775716,-122.392439;new-york,40.730113,-73.988450')
 ) as v(company,name,provider,slug,points)
 loop
  board:=r.provider||':'||r.slug;
  portal:=ezjobs.board_url(r.provider,r.slug);
  insert into ezjobs.companies(id,name,website,mark,careers_url)
   values(r.company,r.name,portal,upper(left(r.name,1)),portal);
  insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status,next_poll_at)
   values(board,r.company,r.provider,r.slug,'Verified public employer feed 2026-12-17','curated',now());
  foreach point in array string_to_array(r.points,';') loop
   loc:=string_to_array(point,',');
   office:=loc[1]||'-'||r.company;
   insert into ezjobs.offices(id,company_id,city_id,area,lat,lng,location_precision,source_reference)
    select office,r.company,c.id,c.name,loc[2]::float8,loc[3]::float8,'city',
     c.name||' city-wide display layout v1; office location unconfirmed'
    from ezjobs.cities c where c.id=loc[1];
   insert into ezjobs.source_offices(source_id,office_id) values(board,office);
  end loop;
 end loop;
end $$;
