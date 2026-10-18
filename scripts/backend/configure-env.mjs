// Run with node --env-file=.env.local. No credential appears in argv or logs.
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";
let cron = process.env.CRON_SECRET;
if (!cron) {
  cron = randomBytes(32).toString("hex");
  await fs.appendFile(".env.local", `\nCRON_SECRET=${cron}\n`, { mode: 0o600 });
}
for (const name of [
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SECRET_KEY",
  "CRON_SECRET",
]) {
  const value = name === "CRON_SECRET" ? cron : process.env[name];
  if (!value) throw Error("Missing " + name);
  try {
    execFileSync(
      "vercel",
      ["env", "add", name, "production", "--scope", "grapevine9", "--force"],
      { input: value, stdio: ["pipe", "pipe", "pipe"] },
    );
    console.log("Configured " + name);
  } catch {
    throw Error("Could not configure " + name);
  }
}
