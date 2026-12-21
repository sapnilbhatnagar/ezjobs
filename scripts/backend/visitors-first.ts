import { withBulkSlot } from "../../server/bulk.ts";

// Bound each protected unit to well below the 90-second crash expiry.
export async function visitorsFirst<T>(run: () => Promise<T>) {
  if (!process.env.SUPABASE_SECRET_KEY) process.loadEnvFile(".env.local");
  const result = await withBulkSlot("expand", async () => ({ value: await run() }));
  if (!result) throw Error("Stopped. Another job, a slow database or the space reserve prevented this batch.");
  return result.value;
}
