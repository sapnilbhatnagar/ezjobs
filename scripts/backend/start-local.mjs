import { mkdirSync, chmodSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
const data = path.resolve("test-results/postgres"),
  socket = `/tmp/ezjobs-pg-${process.getuid()}`;
mkdirSync(data, { recursive: true });
mkdirSync(socket, { recursive: true });
chmodSync(socket, 0o700);
if (!existsSync(path.join(data, "PG_VERSION")))
  execFileSync(
    "initdb",
    [
      "-D",
      data,
      "-U",
      "postgres",
      "--auth-local=trust",
      "--auth-host=reject",
      "--no-instructions",
    ],
    { stdio: "inherit" },
  );
try {
  execFileSync("pg_ctl", ["-D", data, "status"], { stdio: "ignore" });
} catch {
  execFileSync(
    "pg_ctl",
    [
      "-D",
      data,
      "-l",
      path.resolve("test-results/postgres.log"),
      "-o",
      `-k ${socket} -p 56117 -c listen_addresses='' -c max_connections=30`,
      "start",
    ],
    { stdio: "inherit" },
  );
}
console.log(
  "EzJobs isolated test database is ready on its private Unix socket.",
);
