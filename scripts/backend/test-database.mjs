import { execFileSync } from "node:child_process";
import path from "node:path";
import { readdirSync } from "node:fs";
const socket = `/tmp/ezjobs-pg-${process.getuid()}`,
  port = "56117";
const common = [
  "-X",
  "-h",
  socket,
  "-p",
  port,
  "-U",
  "postgres",
  "-v",
  "ON_ERROR_STOP=1",
];
const data = execFileSync(
  "psql",
  [...common, "-d", "postgres", "-Atc", "show data_directory"],
  { encoding: "utf8" },
).trim();
if (data !== path.resolve("test-results/postgres"))
  throw Error(
    "Refusing to run against a database outside this project’s local test cluster",
  );
const database = `ezjobs_test_${process.pid}_${Date.now()}`;
execFileSync("createdb", [
  "-h",
  socket,
  "-p",
  port,
  "-U",
  "postgres",
  database,
]);
try {
  for (const file of [
    "scripts/backend/local-auth-fixture.sql",
    ...readdirSync("supabase/migrations")
      .filter((f) => f.endsWith(".sql") && !f.includes("collection_schedule"))
      .sort()
      .map((f) => `supabase/migrations/${f}`),
    "supabase/tests/workspace.sql",
    "supabase/tests/analytics.sql",
    "supabase/tests/edge-collector.sql",
    "supabase/tests/reviewed-markets.sql",
    "supabase/tests/posting-details.sql",
    "supabase/tests/repeated-listings.sql",
    "supabase/tests/regional-listings.sql",
    "supabase/tests/directory-snapshot.sql",
    "supabase/tests/search-dates.sql",
    "supabase/tests/volume-intake.sql",
    "supabase/tests/browse-facts.sql",
    "supabase/tests/kept-roles.sql",
    "supabase/tests/role-texts.sql",
    "supabase/tests/launches.sql",
    "supabase/tests/tech-first.sql",
    "supabase/tests/lifetime-pass.sql",
    "supabase/tests/job-alerts.sql",
  ])
    execFileSync("psql", [...common, "-d", database, "-q", "-f", file], {
      stdio: "inherit",
    });
} finally {
  execFileSync("dropdb", [
    "-h",
    socket,
    "-p",
    port,
    "-U",
    "postgres",
    database,
  ]);
}
