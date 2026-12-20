// Synthetic local query/structure benchmark. It is not a cloud capacity claim.
import pg from "pg";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
const directoryOnly = process.argv.includes("--directory");
const mapped = directoryOnly ? 40000 : 50000;
const options = {
    host: `/tmp/ezjobs-pg-${process.getuid()}`,
    port: 56117,
    user: "postgres",
    database: "postgres",
  },
  admin = new pg.Client(options);
await admin.connect();
const {
  rows: [actual],
} = await admin.query("show data_directory");
if (actual.data_directory !== path.resolve("test-results/postgres"))
  throw Error("Refusing to benchmark any other database");
const name = `ezjobs_bench_${process.pid}_${Date.now()}`;
await admin.query(`create database ${name}`);
const db = new pg.Client({ ...options, database: name });
await db.connect();
try {
  for (const file of [
    "scripts/backend/local-auth-fixture.sql",
    ...(await fs.readdir("supabase/migrations"))
      .filter((f) => f.endsWith(".sql") && !f.includes("collection_schedule"))
      .sort()
      .map((f) => "supabase/migrations/" + f),
  ])
    await db.query(await fs.readFile(file, "utf8"));
  console.log(
    directoryOnly
      ? "Preparing 40,000 London and 10,000 unpinned GB roles."
      : "Preparing synthetic 50,000-role catalogue and 100,000 accounts with 1,000,000 application records.",
  );
  await db.query(`insert into ezjobs.companies(id,name,website) select 'bench-'||i,'Employer '||i,'https://example.invalid' from generate_series(1,500)i;
 insert into ezjobs.offices(id,company_id,city_id,area,lat,lng) select 'office-'||i,'bench-'||i,'london','London',51.45+(i%50)*.003,-.22+(i%70)*.003 from generate_series(1,500)i;
 insert into ezjobs.jobs(id,company_id,title,team,workplace,description,search_text,source_provider,source_board,source_job_id,source_url,published_at,posted_precision,location_scope,listing_country,location_label)
 select 'bench-job-'||i,'bench-'||((i-1)%500+1),'Engineer '||i,'Engineering','Hybrid',repeat('Build reliable customer services and software products. ',60)||md5(i::text),'Employer Engineer London','greenhouse','benchmark',i::text,'https://example.invalid/roles/'||i,now()-(i%300)*interval '1 hour','exact',
 case when i>${mapped} then 'regional' else 'city' end,
 case when i>${mapped} then 'GB' end,
 case when i>${mapped} then 'England' else 'London' end from generate_series(1,50000)i;
 insert into ezjobs.job_offices(job_id,office_id) select 'bench-job-'||i,'office-'||((i-1)%500+1) from generate_series(1,${mapped})i;
 analyze ezjobs.jobs;analyze ezjobs.job_offices;analyze ezjobs.offices;`);
  if (directoryOnly) await benchmarkDirectory(db);
  else await benchmarkWorkspace(db);
} finally {
  await db.end();
  await admin.query(`drop database ${name}`);
  await admin.end();
}

async function benchmarkWorkspace(db) {
  await db.query(`insert into auth.users(id,email) select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'benchmark-'||i||'@example.invalid' from generate_series(1,100000)i;
 insert into ezjobs.applications(user_id,job_id) select ('10000000-0000-4000-8000-'||lpad(i::text,12,'0'))::uuid,'bench-job-'||((i*10+j)%50000+1) from generate_series(1,100000)i cross join generate_series(1,10)j;
 analyze ezjobs.applications;`);
  const report = {
    synthetic: true,
    roles: 50000,
    accounts: 100000,
    applications: 1000000,
    queries: {},
  };
  for (const [label, sql, args] of [
    [
      "publicSearch",
      "select public.ezjobs_search($1::jsonb)",
      [JSON.stringify({ city: "london", query: "engineer", limit: 40 })],
    ],
    [
      "viewport",
      "select public.ezjobs_search($1::jsonb)",
      [
        JSON.stringify({
          city: "london",
          limit: 40,
          west: -0.16,
          east: -0.1,
          south: 51.49,
          north: 51.54,
        }),
      ],
    ],
    [
      "privateWorkspace",
      "select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000042',false),public.ezjobs_workspace()",
      [],
    ],
  ]) {
    const times = [];
    for (let at = 0; at < 8; at++) {
      const start = performance.now();
      await db.query(sql, args);
      if (at) times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const plan = await db.query(
      "explain (analyze,buffers,format json) " + sql,
      args,
    );
    report.queries[label] = {
      medianMs: Number(times[3].toFixed(2)),
      maxMs: Number(times.at(-1).toFixed(2)),
      plan: plan.rows[0]["QUERY PLAN"],
    };
  }
  report.size = (
    await db.query(
      "select pg_size_pretty(pg_database_size(current_database())) as size",
    )
  ).rows[0].size;
  await fs.mkdir("test-results/production", { recursive: true });
  await fs.writeFile(
    "test-results/production/local-database-benchmark.json",
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify({
      roles: report.roles,
      accounts: report.accounts,
      applications: report.applications,
      size: report.size,
      queries: Object.fromEntries(
        Object.entries(report.queries).map(([key, value]) => [
          key,
          { medianMs: value.medianMs, maxMs: value.maxMs },
        ]),
      ),
    }),
  );
}

async function benchmarkDirectory(db) {
  for (const [city, expected] of [
    ["world", 50000],
    ["country:GB", 50000],
    ["london", 40000],
  ]) {
    const {
      rows: [{ n }],
    } = await db.query("select count(*)::int n from ezjobs._eligible($1)", [
      { city },
    ]);
    assert.equal(n, expected, city);
  }
  const start = performance.now();
  const {
    rows: [{ total }],
  } = await db.query("select ezjobs.refresh_directory() total");
  assert.equal(total, 50000);
  const read = performance.now();
  let version,
    bytes = 0,
    unpinned = 0,
    firstPageBytes = 0;
  const ids = new Set();
  for (let part = 0; part < 5; part++) {
    const {
      rows: [{ page }],
    } = await db.query(
      "select public.ezjobs_directory_snapshot($1,$2)::text page",
      [version, part],
    );
    bytes += Buffer.byteLength(page);
    const data = JSON.parse(page);
    if (!part)
      firstPageBytes = Buffer.byteLength(
        JSON.stringify(data.rows.slice(0, 60)),
      );
    version ??= data.version;
    assert.equal(data.version, version);
    assert.equal(data.parts, 5);
    for (const tuple of data.rows) {
      ids.add(tuple[0]);
      if (tuple[8] === "regional") {
        assert.deepEqual(tuple.slice(13), [[], "GB", "England"]);
        unpinned++;
      }
    }
  }
  assert.equal(ids.size, 50000);
  assert.equal(unpinned, 10000);
  const end = performance.now();
  const {
    rows: [{ disk }],
  } = await db.query(
    "select pg_total_relation_size('ezjobs.directory_parts')::int disk",
  );
  console.log({
    synthetic: true,
    roles: ids.size,
    unpinned,
    bytes,
    firstPageBytes,
    disk,
    buildMs: Math.round(read - start),
    readMs: Math.round(end - read),
  });
}
