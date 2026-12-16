-- Source leads from the CC0 Job Board Directory. Each board re-read using the
-- production adapter, with original publication dates and named hiring cities.
-- Keep the existing 48 reads / 10 min ceiling. Spread large conditional feeds
-- over four hours and leave slack for retries and manual refreshes.
create or replace function ezjobs.poll_interval(p_provider text,p_slug text) returns interval
language sql volatile security definer set search_path='' as $$
 select case
  when exists(select 1 from ezjobs.sources where provider=p_provider and slug=p_slug and board_total>=400) then interval '4 hours'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '3 days') then interval '90 minutes'
  when exists(select 1 from ezjobs.jobs j where j.source_provider=p_provider and j.source_board=p_slug and j.status='open' and not j.is_illustrative and j.published_at>=now()-interval '21 days') then interval '3 hours'
  else interval '6 hours' end
  + pg_catalog.make_interval(mins=>(pg_catalog.random()*8)::integer)
$$;

-- Coordinates from placeInCity, including London's separate layout. These
-- are approximate city markers. Never infer a street address or open a city.
do $$
declare r record; board text; portal text; point text; loc text[]; office text;
begin
 for r in select * from (values
   ('brex','Brex','greenhouse','brex','san-francisco,37.790211,-122.412063;new-york,40.735851,-73.967762;seattle,47.613060,-122.321890'),
   ('wpp-media','WPP Media','greenhouse','wppmedia','london,51.513996,-0.137547;san-francisco,37.803031,-122.394622;new-york,40.733469,-73.995338;bengaluru,12.968161,77.615996;chicago,41.882922,-87.670334;singapore,1.297061,103.835087;toronto,43.666890,-79.384447;dublin,53.348564,-6.282868;amsterdam,52.375285,4.896669;manchester,53.493951,-2.225165;berlin,52.511514,13.398492;sydney,-33.875118,151.191541;paris,48.854125,2.359376;munich,48.147834,11.547519;delhi-ncr,28.489673,77.104292;lisbon,38.732817,-9.165361;los-angeles,34.035278,-118.251822'),
   ('base-power','Base Power','ashby','base-power','austin,30.268448,-97.737275'),
   ('roblox','Roblox','greenhouse','roblox','london,51.520551,-0.118060;san-francisco,37.773537,-122.386880;chicago,41.873633,-87.652171;delhi-ncr,28.481783,77.089548'),
   ('doordash-usa','DoorDash USA','greenhouse','doordashusa','san-francisco,37.779549,-122.414538;new-york,40.741920,-73.983983;chicago,41.896469,-87.652482;boston,42.339801,-71.091929;austin,30.279190,-97.752233;atlanta,33.768524,-84.392255;seattle,47.607764,-122.340515;denver,39.752842,-104.990625;los-angeles,34.045890,-118.261089'),
   ('alan','Alan','ashby','alan','toronto,43.659566,-79.377534;amsterdam,52.370281,4.905255;barcelona,41.403421,2.164900;paris,48.843290,2.363691'),
   ('fever','Fever','greenhouse','feverup','london,51.532057,-0.120513;san-francisco,37.790309,-122.385807;new-york,40.740220,-73.974396;chicago,41.869822,-87.640286;singapore,1.296848,103.839260;toronto,43.667266,-79.388514;dublin,53.332995,-6.260524;amsterdam,52.351305,4.893786;manchester,53.466352,-2.232260;tokyo,35.665542,139.777201;berlin,52.517547,13.383184;barcelona,41.399226,2.186328;sydney,-33.856679,151.202439;paris,48.851060,2.370653;munich,48.124060,11.560824;denver,39.740817,-104.983570;los-angeles,34.062878,-118.249042'),
   ('monks','Monks','greenhouse','monks','london,51.519173,-0.115223;san-francisco,37.775644,-122.391133;new-york,40.736998,-74.006081;chicago,41.875276,-87.661725;singapore,1.292643,103.865590;toronto,43.648128,-79.396965;amsterdam,52.374356,4.884330;tokyo,35.686403,139.770713;berlin,52.517241,13.384315;austin,30.264589,-97.735753;sydney,-33.866303,151.213117;paris,48.839645,2.354469;atlanta,33.761302,-84.396131;munich,48.130196,11.547798;seattle,47.603382,-122.311878;denver,39.734035,-104.982531;delhi-ncr,28.503490,77.102463;los-angeles,34.044541,-118.236899'),
   ('box','Box','greenhouse','boxinc','london,51.502219,-0.094192;san-francisco,37.792790,-122.396525;new-york,40.735570,-73.977597;chicago,41.873387,-87.639635;tokyo,35.674954,139.786207;austin,30.283293,-97.749492;paris,48.847454,2.354126;seattle,47.617732,-122.334543;denver,39.743420,-104.994042;los-angeles,34.048090,-118.237555'),
   ('clickhouse','ClickHouse','ashby','clickhouse','san-francisco,37.782021,-122.411213;new-york,40.741480,-73.995810;chicago,41.872795,-87.640610;singapore,1.281978,103.846703;boston,42.344945,-71.086531;berlin,52.528817,13.403683;austin,30.274468,-97.739482;sydney,-33.868085,151.190833;atlanta,33.758287,-84.385774;seattle,47.603127,-122.348186;denver,39.764753,-104.988944;delhi-ncr,28.494486,77.102944;los-angeles,34.050704,-118.249195'),
   ('horizon3-ai','Horizon3.ai','ashby','horizon3ai','london,51.515786,-0.069420;san-francisco,37.782238,-122.388823;new-york,40.755309,-73.979622;chicago,41.886365,-87.625016;singapore,1.305506,103.860677;toronto,43.639027,-79.385462;amsterdam,52.373636,4.906148;seattle,47.620669,-122.342893'),
   ('pennylane','Pennylane','ashby','pennylane','berlin,52.518640,13.412182;paris,48.849931,2.353538;munich,48.141732,11.578985'),
   ('qualtrics','Qualtrics','greenhouse','qualtrics','london,51.528071,-0.085456;chicago,41.885669,-87.653161;singapore,1.280087,103.850541;toronto,43.658480,-79.378212;dublin,53.337476,-6.265328;amsterdam,52.352758,4.881672;tokyo,35.688015,139.776531;paris,48.843134,2.342021;munich,48.123814,11.562260;seattle,47.609080,-122.351254'),
   ('coupang','Coupang','greenhouse','coupang','san-francisco,37.785879,-122.403646;bengaluru,12.965675,77.614700;singapore,1.310116,103.856000;tokyo,35.689604,139.779413;seattle,47.614403,-122.335513'),
   ('crusoe','Crusoe','ashby','Crusoe','san-francisco,37.795858,-122.411219;new-york,40.745348,-73.991976;dublin,53.339381,-6.256073;denver,39.763358,-105.002579'),
   ('ping-identity','Ping Identity','greenhouse','pingidentity','bengaluru,12.972144,77.613570;singapore,1.300029,103.835392;austin,30.265090,-97.748153;atlanta,33.754966,-84.374694;denver,39.748315,-105.000710'),
   ('real-chemistry','Real Chemistry','greenhouse','realchemistry','london,51.522513,-0.137323;san-francisco,37.798035,-122.385545;new-york,40.746376,-73.997863;chicago,41.882540,-87.670604;singapore,1.280452,103.861445;boston,42.350365,-71.099684;manchester,53.479213,-2.220231'),
   ('enpal','Enpal','ashby','enpal','berlin,52.524574,13.405248;munich,48.138362,11.547853'),
   ('riot-games','Riot Games','greenhouse','riotgames','san-francisco,37.790651,-122.404160;singapore,1.297051,103.857353;dublin,53.358564,-6.261173;tokyo,35.671912,139.766795;berlin,52.506106,13.402903;sydney,-33.878595,151.218187;los-angeles,34.052459,-118.255953'),
   ('cerebras-systems','Cerebras Systems','ashby','cerebras','san-francisco,37.785221,-122.389673;bengaluru,12.971795,77.600067;toronto,43.644832,-79.367299'),
   ('natera','Natera','greenhouse','natera','san-francisco,37.798782,-122.391960;new-york,40.758023,-73.993199;chicago,41.890989,-87.658137;boston,42.355192,-71.065466;austin,30.269555,-97.732970;seattle,47.609859,-122.315703'),
   ('veeam-software','Veeam Software','greenhouse','veeamsoftware','london,51.513504,-0.075146;san-francisco,37.792789,-122.400226;new-york,40.736245,-73.985046;bengaluru,12.982202,77.610390;singapore,1.293040,103.845529;toronto,43.654144,-79.364204;tokyo,35.688925,139.765009;barcelona,41.387493,2.162761;sydney,-33.858790,151.197164;paris,48.862947,2.336344;atlanta,33.770519,-84.407513;munich,48.129241,11.568711;seattle,47.601771,-122.329914;delhi-ncr,28.483835,77.073474;lisbon,38.709905,-9.146345'),
   ('lightspeed','Lightspeed','ashby','lightspeedhq','london,51.499092,-0.115224;new-york,40.748381,-73.974691;toronto,43.662301,-79.378632;boston,42.354227,-71.077968;amsterdam,52.357717,4.898453;berlin,52.506078,13.387980;sydney,-33.873708,151.216628;paris,48.867215,2.354540;munich,48.138493,11.579313;seattle,47.610814,-122.324174'),
   ('oscar-health','Oscar Health','greenhouse','oscar','san-francisco,37.792108,-122.420672;new-york,40.741282,-73.995981;boston,42.358828,-71.101742;atlanta,33.767905,-84.391404;los-angeles,34.033257,-118.262759'),
   ('okx','OKX','greenhouse','okx','london,51.513502,-0.129121;san-francisco,37.784104,-122.403602;new-york,40.743783,-73.994513;singapore,1.292867,103.842662'),
   ('maintainx','MaintainX','ashby','maintainx','san-francisco,37.787112,-122.404236;new-york,40.737062,-73.969360;toronto,43.648798,-79.399137;dublin,53.340569,-6.248691;boston,42.347483,-71.104644;austin,30.265964,-97.754394;atlanta,33.776054,-84.385279;seattle,47.614557,-122.332513;denver,39.749765,-105.009566'),
   ('icapital','iCapital','greenhouse','icapitalnetwork','london,51.517969,-0.175907;new-york,40.724817,-73.994020;singapore,1.292514,103.859272;toronto,43.655938,-79.402298;tokyo,35.665084,139.763053;lisbon,38.730734,-9.145657'),
   ('engine','Engine','greenhouse','engine','chicago,41.869896,-87.636985;denver,39.756397,-105.002543'),
   ('lyft','Lyft','greenhouse','lyft','san-francisco,37.796464,-122.410332;new-york,40.731926,-73.984259;toronto,43.663239,-79.373738;seattle,47.594900,-122.338670'),
   ('scopely','Scopely','greenhouse','scopely','london,51.527325,-0.090194;san-francisco,37.794523,-122.392441;bengaluru,12.971555,77.590100;dublin,53.351778,-6.284111;tokyo,35.686935,139.768828;barcelona,41.409637,2.165696;los-angeles,34.034547,-118.267027'),
   ('nice','NICE','greenhouse','nice','london,51.532927,-0.128716;singapore,1.295330,103.856484;tokyo,35.678963,139.750599;berlin,52.528517,13.409590;sydney,-33.869781,151.209946;atlanta,33.748512,-84.388933'),
   ('planet','Planet','greenhouse','planetlabs','london,51.497227,-0.083409;san-francisco,37.790506,-122.395171;singapore,1.292480,103.855706;berlin,52.508621,13.394397;denver,39.755804,-104.999752'),
   ('sentinelone','SentinelOne','greenhouse','sentinellabs','san-francisco,37.801292,-122.410015;new-york,40.747501,-73.975024;bengaluru,12.978897,77.589190;singapore,1.295126,103.866008;boston,42.343974,-71.089271;amsterdam,52.354809,4.908692;tokyo,35.678996,139.762633;delhi-ncr,28.499037,77.088358'),
   ('equipmentshare','EquipmentShare','greenhouse','equipmentsharecom','san-francisco,37.774655,-122.408696;chicago,41.878874,-87.634269;austin,30.274659,-97.725589;atlanta,33.754930,-84.409187;seattle,47.616022,-122.330257;denver,39.753162,-104.996603'),
   ('playstation-global','PlayStation Global','greenhouse','sonyinteractiveentertainmentglobal','london,51.521879,-0.139064;san-francisco,37.794123,-122.391865;singapore,1.292613,103.862312;dublin,53.341086,-6.267997;tokyo,35.678416,139.760351;berlin,52.514381,13.431469;austin,30.274344,-97.758641;los-angeles,34.049291,-118.242946'),
   ('motive','Motive','greenhouse','gomotive','london,51.523222,-0.128570;san-francisco,37.781992,-122.379057;new-york,40.751312,-73.972575;bengaluru,12.973038,77.611724;toronto,43.652331,-79.363227;austin,30.259562,-97.753792;seattle,47.618913,-122.333238'),
   ('precision-medicine-group','Precision Medicine Group','greenhouse','precisionmedicinegroup','london,51.499518,-0.078125;san-francisco,37.801851,-122.399741;new-york,40.740163,-74.001571;bengaluru,12.989615,77.603675;chicago,41.886920,-87.659459;singapore,1.289290,103.848425;berlin,52.524973,13.408469'),
   ('aeg-worldwide','AEG Worldwide','greenhouse','aegworldwide','san-francisco,37.796038,-122.388498;new-york,40.730489,-73.979676;chicago,41.886803,-87.669800;boston,42.334393,-71.076305;austin,30.260511,-97.756987;seattle,47.617491,-122.324873;denver,39.754625,-104.995939;los-angeles,34.049951,-118.259788'),
   ('eliseai','EliseAI','ashby','eliseai','san-francisco,37.788189,-122.406007;new-york,40.735288,-73.972277;chicago,41.873403,-87.642115;toronto,43.657115,-79.381495;boston,42.345668,-71.084316;austin,30.284171,-97.736238'),
   ('ensono','Ensono','greenhouse','ensono','london,51.514151,-0.132149;bengaluru,12.968643,77.595442'),
   ('alo','ALO','greenhouse','aloyoga','london,51.519904,-0.086356;new-york,40.753173,-74.005929;chicago,41.882513,-87.638927;toronto,43.641564,-79.370074;dublin,53.348937,-6.272560;boston,42.340439,-71.092552;amsterdam,52.366196,4.903715;manchester,53.486238,-2.262498;berlin,52.518346,13.414893;austin,30.281111,-97.739472;sydney,-33.871221,151.201313;paris,48.845170,2.347349;munich,48.143090,11.575876;los-angeles,34.053512,-118.250737'),
   ('drw','DRW','greenhouse','drweng','london,51.499787,-0.117124;new-york,40.742640,-73.996043;chicago,41.892087,-87.637382;singapore,1.287596,103.846936;amsterdam,52.367291,4.882939;austin,30.265833,-97.760499'),
   ('hims-hers','Hims & Hers','ashby','hims-and-hers','london,51.525793,-0.067463;san-francisco,37.782368,-122.389373'),
   ('quince','Quince','greenhouse','quince','london,51.514531,-0.064189;san-francisco,37.786134,-122.384171;bengaluru,12.983595,77.597062;toronto,43.642592,-79.376875;berlin,52.525847,13.401689;barcelona,41.401104,2.162352;delhi-ncr,28.488227,77.088467'),
   ('sony-music','Sony Music','greenhouse','sonymusicentertainment','new-york,40.742609,-73.998404;berlin,52.515017,13.418331;paris,48.852978,2.360297;los-angeles,34.063314,-118.251831'),
   ('newsbreak','NewsBreak','greenhouse','newsbreak','san-francisco,37.781912,-122.419549;new-york,40.748175,-73.988170'),
   ('sharkninja','SharkNinja','greenhouse','sharkninjaoperatingllc','london,51.517342,-0.063439;new-york,40.736048,-73.994984;toronto,43.650691,-79.398022;amsterdam,52.375328,4.878538;paris,48.869812,2.339430'),
   ('whoop','WHOOP','ashby','whoop','boston,42.355441,-71.058052'),
   ('datavant','Datavant','greenhouse','datavant2','new-york,40.737023,-74.003244;barcelona,41.391846,2.154669;atlanta,33.778115,-84.379087'),
   ('via','Via','greenhouse','via','london,51.524615,-0.092175;san-francisco,37.796016,-122.400933;new-york,40.755841,-73.979894;chicago,41.881279,-87.643471;toronto,43.658121,-79.365728;amsterdam,52.371054,4.876384;tokyo,35.692195,139.773381;berlin,52.521614,13.415599;austin,30.266430,-97.755847;paris,48.863257,2.330296;atlanta,33.756023,-84.386644;seattle,47.623996,-122.319436;denver,39.751797,-104.998872;los-angeles,34.043781,-118.267114'),
   ('zocdoc','Zocdoc','greenhouse','zocdoc','new-york,40.734903,-73.974593'),
   ('allara-health','Allara Health','ashby','allarahealth','new-york,40.730977,-73.984777'),
   ('wiz','Wiz','greenhouse','wizinc','london,51.524520,-0.133996;new-york,40.747303,-73.995114;bengaluru,12.986377,77.612301;singapore,1.283854,103.841836;toronto,43.636790,-79.383804;amsterdam,52.357583,4.864319;berlin,52.536052,13.398049;paris,48.864535,2.363282;munich,48.154300,11.552137;delhi-ncr,28.490479,77.081410'),
   ('anaplan','Anaplan','greenhouse','anaplan','london,51.529028,-0.069647;san-francisco,37.800573,-122.389105;new-york,40.750848,-73.984276;bengaluru,12.965294,77.606439;chicago,41.891476,-87.647422;singapore,1.298326,103.846279;manchester,53.492953,-2.242693;tokyo,35.683306,139.761192;austin,30.270037,-97.736237;sydney,-33.873642,151.220146;paris,48.864799,2.332954;atlanta,33.776155,-84.388363;munich,48.141301,11.589119;delhi-ncr,28.483899,77.100270'),
   ('voodoo','Voodoo','ashby','voodoo','london,51.514981,-0.067058;amsterdam,52.362842,4.873477;berlin,52.519172,13.387462;barcelona,41.401672,2.182165;paris,48.854288,2.374712;lisbon,38.716961,-9.153551'),
   ('commure','Commure','ashby','commure','san-francisco,37.780367,-122.403638;new-york,40.745936,-73.989238;boston,42.358067,-71.091716;austin,30.273140,-97.763413;delhi-ncr,28.499937,77.103827;los-angeles,34.062359,-118.253421'),
   ('kaseya','Kaseya','greenhouse','kaseya','san-francisco,37.777021,-122.400678;bengaluru,12.964285,77.602823;toronto,43.642514,-79.398520;dublin,53.356176,-6.255074;sydney,-33.869394,151.203535'),
   ('xometry','Xometry','greenhouse','xometry','bengaluru,12.966876,77.598693;chicago,41.885311,-87.629378;austin,30.264392,-97.737396;seattle,47.617697,-122.332046;denver,39.742886,-104.990534;los-angeles,34.045488,-118.246011'),
   ('sarvam','Sarvam','ashby','sarvam','bengaluru,12.959826,77.610338;delhi-ncr,28.498710,77.092424'),
   ('tenstorrent','Tenstorrent','greenhouse','tenstorrent','bengaluru,12.981490,77.614297;singapore,1.288322,103.865989;toronto,43.650039,-79.364299;boston,42.357772,-71.064775;tokyo,35.677685,139.774663;austin,30.272897,-97.738526;munich,48.126163,11.567190'),
   ('inmobi','InMobi','greenhouse','inmobi','london,51.524090,-0.116772;san-francisco,37.774877,-122.404308;new-york,40.749095,-73.983528;bengaluru,12.991290,77.611686;tokyo,35.673159,139.769156'),
   ('plaud','Plaud','ashby','plaud','london,51.519583,-0.180910;san-francisco,37.778596,-122.416631;singapore,1.295534,103.865737;tokyo,35.685033,139.769397;seattle,47.604270,-122.322146'),
   ('checkr','Checkr','greenhouse','checkr','san-francisco,37.774014,-122.400073;chicago,41.897218,-87.644776;atlanta,33.770196,-84.391105;denver,39.755168,-105.012512'),
   ('zoox','Zoox','lever','zoox','san-francisco,37.783258,-122.417917;boston,42.352728,-71.104488;austin,30.278103,-97.757669;atlanta,33.768193,-84.381846;los-angeles,34.052449,-118.264284'),
   ('the-scion-group','The Scion Group','greenhouse','thesciongroupllc','new-york,40.741602,-74.006672;chicago,41.898840,-87.644864;austin,30.277302,-97.733919;atlanta,33.760387,-84.380150;denver,39.746617,-104.989140'),
   ('compass','Compass','greenhouse','urbancompass','san-francisco,37.794362,-122.408238;new-york,40.743757,-73.973982;chicago,41.889748,-87.663031;boston,42.360012,-71.089928;austin,30.280358,-97.750274;seattle,47.610934,-122.326848;denver,39.755891,-104.996591'),
   ('cato-networks','Cato Networks','greenhouse','catonetworks','london,51.520882,-0.142501;san-francisco,37.781507,-122.398481;new-york,40.751716,-74.008743;chicago,41.886878,-87.667986;singapore,1.278269,103.851416;boston,42.347919,-71.070964;amsterdam,52.353234,4.890067;tokyo,35.686313,139.753604;barcelona,41.390818,2.160675;paris,48.859609,2.346217;atlanta,33.759986,-84.393340;munich,48.127114,11.560319;denver,39.760075,-104.989866;los-angeles,34.049159,-118.236590'),
   ('airtrunk','AirTrunk','greenhouse','airtrunk','singapore,1.286356,103.847554;tokyo,35.684806,139.753125;sydney,-33.872864,151.202157'),
   ('monster-energy','Monster Energy','greenhouse','monsterenergy','san-francisco,37.773490,-122.390511;chicago,41.878342,-87.633033;toronto,43.665949,-79.376015;boston,42.354682,-71.059146;austin,30.268396,-97.743032;atlanta,33.755248,-84.401970;seattle,47.612791,-122.329098;denver,39.760646,-104.983041'),
   ('artefact','Artefact','greenhouse','artefact','london,51.518484,-0.116160;new-york,40.754573,-73.998070;berlin,52.510704,13.380728;paris,48.862162,2.343857;munich,48.142672,11.542350'),
   ('reformation','Reformation','greenhouse','reformation','san-francisco,37.801809,-122.396818;new-york,40.732020,-73.971632;chicago,41.889797,-87.629502;toronto,43.649336,-79.385318;boston,42.335848,-71.081628;austin,30.265273,-97.738358;paris,48.865220,2.336423;atlanta,33.749771,-84.384067;los-angeles,34.061012,-118.264098'),
   ('digitalocean','DigitalOcean','greenhouse','digitalocean98','san-francisco,37.780747,-122.393621;new-york,40.740774,-73.982271;bengaluru,12.979279,77.601123;boston,42.347829,-71.075366;austin,30.280491,-97.731700;atlanta,33.770455,-84.376762;seattle,47.613532,-122.342970;denver,39.747086,-105.001603'),
   ('quera-computing','QuEra Computing','greenhouse','queracomputinginc','boston,42.345663,-71.062525'),
   ('kepler-group','Kepler Group','greenhouse','keplergroup','london,51.526301,-0.082004;new-york,40.743014,-74.010516;toronto,43.663596,-79.393296'),
   ('think-academy-us','Think Academy US','greenhouse','thinkacademyus','san-francisco,37.790906,-122.411181;new-york,40.741568,-73.974817;toronto,43.656157,-79.394076;boston,42.349501,-71.065150;tokyo,35.679227,139.758005;seattle,47.605683,-122.325209'),
   ('chainalysis','Chainalysis','ashby','chainalysis-careers','london,51.523489,-0.121804;new-york,40.742141,-73.966047;singapore,1.296170,103.840126;tokyo,35.673891,139.772063;delhi-ncr,28.495540,77.105983'),
   ('accordion','Accordion','greenhouse','accordion','london,51.497614,-0.115807;san-francisco,37.779018,-122.411851;new-york,40.723804,-73.986668;chicago,41.874367,-87.662294;boston,42.353994,-71.084513;atlanta,33.768461,-84.387058;los-angeles,34.049622,-118.246229'),
   ('amae-health','Amae Health','greenhouse','amaehealth','san-francisco,37.778287,-122.391898;new-york,40.733030,-73.973562;boston,42.347298,-71.086014;los-angeles,34.053356,-118.259869'),
   ('glean','Glean','greenhouse','gleanwork','london,51.513213,-0.073639;san-francisco,37.786080,-122.413748;new-york,40.738480,-73.983309;bengaluru,12.965655,77.601615'),
   ('addepar','Addepar','greenhouse','addepar1','london,51.526820,-0.089945;new-york,40.739130,-74.010265;singapore,1.303338,103.850617'),
   ('ixl-learning','IXL Learning','greenhouse','ixllearning','london,51.517088,-0.140299;san-francisco,37.776582,-122.393538;chicago,41.888373,-87.644056;toronto,43.639300,-79.386238;boston,42.346563,-71.088810;denver,39.751739,-105.000684;los-angeles,34.049810,-118.248128'),
   ('factory','Factory','ashby','factory','london,51.502021,-0.093453;san-francisco,37.792534,-122.382091;new-york,40.731901,-73.988455;chicago,41.876321,-87.667213;singapore,1.284876,103.848225;boston,42.352994,-71.086056;austin,30.282839,-97.743774;atlanta,33.763564,-84.397719;seattle,47.606082,-122.315060;denver,39.746737,-104.988765;los-angeles,34.049674,-118.266231'),
   ('dualentry','DualEntry','ashby','dualentry','london,51.523295,-0.131434;san-francisco,37.791002,-122.388475;new-york,40.729524,-73.980644'),
   ('docplanner','Docplanner','ashby','docplanner','london,51.497045,-0.078715;amsterdam,52.365760,4.889975;berlin,52.519671,13.381482;barcelona,41.402498,2.171496'),
   ('snorkel-ai','Snorkel AI','greenhouse','snorkelai','san-francisco,37.778352,-122.404087;new-york,40.743713,-73.994635'),
   ('nubank','Nubank','ashby','nubank','san-francisco,37.776247,-122.387076;toronto,43.655226,-79.376864;berlin,52.523493,13.387168'),
   ('kalshi','Kalshi','ashby','kalshi','new-york,40.742612,-73.997061'),
   ('c3-ai','C3 AI','greenhouse','c3iot','london,51.513397,-0.073216;san-francisco,37.787480,-122.391272;new-york,40.735259,-73.994570;bengaluru,12.992317,77.605829;chicago,41.875574,-87.659787;paris,48.850852,2.347928;atlanta,33.775865,-84.377166;munich,48.149153,11.570434'),
   ('kikoff','Kikoff','greenhouse','kikoff','san-francisco,37.771304,-122.390842'),
   ('tebi','Tebi','ashby','tebi','london,51.538224,-0.123669;amsterdam,52.372517,4.890204;berlin,52.522702,13.419656;barcelona,41.391034,2.173931;munich,48.139734,11.572217')
 ) as v(company,name,provider,slug,points)
 loop
  board:=r.provider||':'||r.slug;
  portal:=ezjobs.board_url(r.provider,r.slug);
  insert into ezjobs.companies(id,name,website,mark,careers_url)
   values(r.company,r.name,portal,upper(left(r.name,1)),portal);
  insert into ezjobs.sources(id,company_id,provider,slug,provenance,identity_status,next_poll_at)
   values(board,r.company,r.provider,r.slug,'Verified public employer feed 2026-12-16','curated',now());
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
