import { execFileSync } from "node:child_process";
import path from "node:path";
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
    "supabase/migrations/202610180001_ezjobs_core.sql",
    "supabase/tests/workspace.sql",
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
