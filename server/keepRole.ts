// Saves one job index role into the account's database, once, when its owner saves it. The role is
// read from the index with the caller's own sign-in, so a locked role never gives up its link here.
import { indexId } from "../shared/jobIndex/codec.ts";
import { STAND_INS } from "../shared/jobIndex/reach.ts";
import type { publicRole } from "../cloudflare/jobIndex/api.ts";
import { serviceRpc } from "./serviceRpc.ts";

export const INDEX = "https://ezjobs-index.sapnilbhatnagar07.workers.dev";
type Role = ReturnType<typeof publicRole>;
const countries = new Intl.DisplayNames("en", { type: "region" });
/** The employer's own careers page. Shared hiring systems keep each employer under its own path. */
export function careersPage(link: string) {
  const url = new URL(link), parts = url.pathname.split("/").filter(Boolean);
  // Two-letter employer names are valid. Only Rippling puts a locale before the tenant.
  const first = url.hostname === "ats.rippling.com" && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(parts[0]) && parts[2] === "jobs"
    ? parts[1] : parts[0];
  return url.origin + (first && /(?:^|\.)(?:greenhouse\.io|lever\.co|ashbyhq\.com|rippling\.com|smartrecruiters\.com|workable\.com)$/.test(url.hostname) ? "/" + first : "");
}
export async function keepRole(id: unknown, user: string, authorization: string): Promise<{ status: number; error?: string }> {
  if (typeof id !== "string" || !indexId.test(id)) return { status: 400, error: "This role cannot be saved." };
  const res = await fetch(`${INDEX}/role/${id}?access=full`, { headers: { Authorization: authorization }, redirect: "error", signal: AbortSignal.timeout(8000) });
  if (res.status === 404) return { status: 404, error: "This role is no longer listed." };
  if (!res.ok) throw Error("index_unavailable");
  const role = (await res.json()) as Role;
  if (role.id !== id) throw Error("index_mismatch");
  if (role.locked || !role.source_url) return { status: 402, error: "Unlock this role to save it." };
  await serviceRpc("ezjobs_keep_role", {
    p_user: user,
    p_role: { ...role, country_name: STAND_INS[role.listing_country]?.[1] ?? countries.of(role.listing_country), company: { id: role.company.id, name: role.company.name, mark: role.company.mark, website: careersPage(role.source_url) } },
  }, 9000);
  return { status: 200 };
}
