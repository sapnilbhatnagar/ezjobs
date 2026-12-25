import { serviceRpc } from "./serviceRpc.ts";

// Acquire and measure in one small call. Busy, slow and unavailable all
// mean stop. A lost response leaves a short expiring lease, never a retry.
export async function withBulkSlot<T>(
  action: "collect" | "expand",
  run: (owner: string) => Promise<T>,
  rpc = serviceRpc,
): Promise<T | undefined> {
  const p_owner = crypto.randomUUID();
  const slot = (p_action: string) =>
    rpc<boolean>("ezjobs_bulk_slot", { p_owner, p_action }, 1500);
  const start = Date.now();
  if ((await slot(action)) !== true) return;
  try {
    if (Date.now() - start > 1000) return;
    return await run(p_owner);
  } finally {
    await slot("release");
  }
}
