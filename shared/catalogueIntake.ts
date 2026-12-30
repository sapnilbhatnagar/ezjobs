// Matches ezjobs_reconcile_source in 202612211751_collection_budget.sql.
// Existing roles can still be refreshed and closed above the intake limit.
export const INTAKE_LIMIT_BYTES = 440_000_000;

export function catalogueIntake(bytes: number) {
  if (!Number.isSafeInteger(bytes) || bytes <= 0) return "unknown";
  return bytes >= INTAKE_LIMIT_BYTES ? "paused" : "open";
}
