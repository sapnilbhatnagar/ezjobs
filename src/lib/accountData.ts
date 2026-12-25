import { getBackend, rpc, sessionFor } from "./backend";
export async function downloadAccountData(account: {
  id: string;
  email?: string;
  created_at: string;
}) {
  const output: Record<string, unknown> = {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    account,
    analytics_consent: await rpc("ezjobs_my_analytics_consent", {}, account.id),
    job_emails: await rpc("ezjobs_job_alerts", {}, account.id),
  };
  let bytes = 0;
  for (const kind of ["preferences", "applications", "activity"]) {
    const rows: unknown[] = [];
    let after = "";
    do {
      const page = await rpc<{ items: unknown[]; next_cursor: string | null }>(
        "ezjobs_export_page",
        { p_kind: kind, p_after: after, p_limit: 100 },
        account.id,
      );
      bytes += new Blob([JSON.stringify(page.items)]).size;
      if (bytes > 50 * 1024 * 1024)
        throw Error(
          "This export is too large for this browser. Nothing was downloaded.",
        );
      rows.push(...page.items);
      if (page.next_cursor === after)
        throw Error("The export could not finish. Please retry.");
      after = page.next_cursor ?? "";
    } while (after);
    output[kind] = rows;
  }
  const href = URL.createObjectURL(
      new Blob([JSON.stringify(output, null, 2)], { type: "application/json" }),
    ),
    link = document.createElement("a");
  link.href = href;
  link.download = `ezjobs-account-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
export async function deleteOwnAccount(password: string, userId: string) {
  const { auth } = await getBackend();
  const session = await sessionFor(userId);
  if (!session) throw Error("Sign in again before deleting your account.");
  const response = await fetch("/api/account", {
    method: "DELETE",
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ password, confirmation: "DELETE" }),
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json();
  if (!response.ok)
    throw Error(data.error ?? "Your account could not be deleted.");
  await auth.signOut({ scope: "local" });
  location.assign("/login?deleted=1");
}
