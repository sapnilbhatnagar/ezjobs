// Deletes only this project's synthetic example.invalid integration-test accounts.
import fs from "node:fs/promises";
const url = process.env.SUPABASE_URL,
  key = process.env.SUPABASE_SECRET_KEY;
if (url !== "https://jwazxgxywjnlldufrowx.supabase.co" || !key)
  throw Error("Expected the dedicated EzJobs test destination.");
const headers = { apikey: key, Authorization: "Bearer " + key };
let removed = 0;
const response = await fetch(
  url + "/auth/v1/admin/users?page=1&per_page=1000",
  { headers, redirect: "error" },
);
if (!response.ok) throw Error("Could not list disposable accounts");
const { users } = await response.json();
for (const user of users) {
  if (
    !/^ezjobs-test-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}@example\.invalid$/.test(
      user.email ?? "",
    )
  )
    continue;
  const deletion = await fetch(
    url + "/auth/v1/admin/users/" + encodeURIComponent(user.id),
    { method: "DELETE", headers, redirect: "error" },
  );
  if (!deletion.ok) throw Error("Disposable account cleanup failed");
  removed++;
}
await fs.rm("test-results/production/accounts.json", { force: true });
await fs.writeFile(
  "test-results/production/account-cleanup.json",
  JSON.stringify(
    {
      removed,
      scope: "Dedicated EzJobs synthetic example.invalid accounts only",
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ disposableAccountsRemoved: removed }));
