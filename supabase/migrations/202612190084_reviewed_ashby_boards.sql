-- Reviewed the six public Ashby boards against company names, job URLs,
-- dated openings and supported locations. The standard worker checks each
-- feed again. Never insert a listing from the screening report.
-- Coordinates from placeInCity, including London's separate layout. These
-- are approximate city markers. Never infer a street address or open a city.
do $$
declare r record; board text; portal text; point text; loc text[]; office text;
begin
 for r in select * from (values
   ('checkout-com','Checkout.com','ashby','checkout.com','london,51.503763,-0.092666;paris,48.844011,2.335826;atlanta,33.770089,-84.393459;new-york,40.746020,-73.980302;san-francisco,37.791375,-122.387403;sydney,-33.865088,151.197587;berlin,52.523710,13.422462;tokyo,35.673955,139.782062;singapore,1.307427,103.861913;barcelona,41.400915,2.186897'),
   ('saronic','Saronic','ashby','saronic','austin,30.282742,-97.754893'),
   ('apex-space','Apex','ashby','apex-technology-inc','los-angeles,34.054565,-118.257420;seattle,47.624392,-122.345119;denver,39.733203,-104.983851'),
   ('iceye','ICEYE','ashby','iceye','tokyo,35.678289,139.776200;berlin,52.512369,13.424937;munich,48.129411,11.572007;amsterdam,52.350862,4.884433;delhi-ncr,28.509106,77.081815'),
   ('harmattan-ai','Harmattan AI','ashby','harmattan-ai','paris,48.866831,2.369554;austin,30.256148,-97.742066;london,51.527567,-0.085710'),
   ('hadrian','Hadrian','ashby','hadrian-automation','los-angeles,34.032068,-118.245629;san-francisco,37.790878,-122.396240;seattle,47.616877,-122.313248')
 ) as v(company,name,provider,slug,points)
 loop
  board:=r.provider||':'||r.slug;
  portal:=ezjobs.board_url(r.provider,r.slug);
  insert into ezjobs.companies(id,name,website,mark,careers_url)
   values(r.company,r.name,portal,upper(left(r.name,1)),portal);
  insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status,next_poll_at)
   values(board,r.company,r.provider,r.slug,'Verified public employer feed 2026-12-19','curated',now());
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
