import { SignJWT, importPKCS8 } from "jose";
import { readGoogleResults, saveGoogleResults, readSearchSnapshot } from "./worldStorage.ts";

import { googleAccess, googleScope, tokenUrl } from "./searchOAuth.ts";

const site = encodeURIComponent("https://www.ezjobs.company/");


async function accessToken(credentials: string, signal: AbortSignal) {
  const { client_email, private_key } = JSON.parse(credentials);
  const key = await importPKCS8(private_key, "RS256");
  const assertion = await new SignJWT({ scope: googleScope }).setProtectedHeader({ alg: "RS256" })
    .setIssuer(client_email).setAudience(tokenUrl).setIssuedAt().setExpirationTime("5m").sign(key);
  const response = await fetch(tokenUrl, {
    method: "POST", signal,
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw Error("google_token_" + response.status);
  const { access_token } = await response.json();
  if (!access_token) throw Error("google_missing_token");
  return access_token;
}

type Day = { keys: string[]; clicks: number; impressions: number; position: number };

// Group by date so that we can show the actual last day Google has finalised.
export function searchTotals(rows: Day[]) {
  if (!rows.length) return null;
  let clicks = 0, impressions = 0, totalPosition = 0;
  const dates = rows.map(row => {
    if (!/^\d{4}-\d\d-\d\d$/.test(row.keys[0]) || !Number.isSafeInteger(row.clicks) ||
        !Number.isSafeInteger(row.impressions) || !Number.isFinite(row.position) ||
        row.clicks < 0 || row.impressions < row.clicks || row.position < 0) throw Error("google_invalid_report");
    clicks += row.clicks;
    impressions += row.impressions;
    totalPosition += row.position * row.impressions;
    return row.keys[0];
  }).sort();
  return {
    start: dates[0], end: dates[dates.length - 1], clicks, impressions,
    ctr: impressions ? 100 * clicks / impressions : null,
    position: impressions ? totalPosition / impressions : null,
  };
}

export async function fetchGoogleTotals(token: string, signal: AbortSignal) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Los_Angeles" }).format(new Date());
  const date = (days: number) => new Date(Date.parse(today) - days * 86400000).toISOString().slice(0, 10);
  const response = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${site}/searchAnalytics/query`, {
    method: "POST", signal,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "web", startDate: date(28), endDate: date(1),
      dimensions: ["date"], aggregationType: "byProperty", dataState: "final", rowLimit: 28 }),
  });
  if (!response.ok) throw Error("google_search_" + response.status);
  const body = await response.json();
  if (body.responseAggregationType !== "byProperty" && !Array.isArray(body.rows)) throw Error("google_invalid_response");
  return searchTotals(body.rows ?? []);
}

type GoogleTotals = ReturnType<typeof searchTotals>;
type Sync = { at: string; totals: GoogleTotals };

function savedSync(value: unknown): Sync | null {
  if (!value || typeof value !== "object" || !("at" in value) || typeof value.at !== "string" ||
      !Number.isFinite(Date.parse(value.at)) || !("totals" in value)) return null;
  if (value.totals === null) return { at: value.at, totals: null };
  const { start, end, clicks, impressions, ctr, position } = value.totals as NonNullable<GoogleTotals>;
  if (![start, end].every(day => /^\d{4}-\d{2}-\d{2}$/.test(day)) ||
      ![clicks, impressions].every(Number.isSafeInteger) ||
      ![ctr, position].every(v => v === null || Number.isFinite(v))) return null;
  return { at: value.at, totals: { start, end, clicks, impressions, ctr, position } };
}

async function sync() {
  const signal = AbortSignal.timeout(9500);
  try {
    const credentials = process.env.GSC_SERVICE_ACCOUNT;
    const token = process.env.GSC_OAUTH ? await googleAccess(signal)
      : credentials ? await accessToken(credentials, signal) : null;
    if (!token) return { status: "disconnected" as const };
    const totals = await fetchGoogleTotals(token, signal);
    const report = { totals, at: new Date().toISOString() };
    await saveGoogleResults(report).catch(() => null);
    return { status: "connected" as const, report };
  } catch (error) {
    if (error instanceof Error && error.message === "google_search_403") return { status: "denied" as const };
    if (error instanceof Error && error.message === "google_expired") return { status: "expired" as const };
    return { status: "unavailable" as const };
  }
}

export async function searchReport() {
  const [performance, snapshot] = await Promise.all([sync(), readSearchSnapshot().catch(() => null)]);
  const last = performance.status === "connected" ? performance.report :
    await readGoogleResults().then(savedSync).catch(() => null);
  const fallback = snapshot?.performance;
  const totals = last ? last.totals : fallback ? { ...fallback, ctr: 100 * fallback.clicks / fallback.impressions } : null;
  const coverage = snapshot ? { date: snapshot.date, indexed: snapshot.indexed, excluded: snapshot.excluded } : null;
  return { status: performance.status, totals, coverage, lastSync: last?.at ?? null, canConnect: !!process.env.GSC_OAUTH };
}
export type SearchReport = Awaited<ReturnType<typeof searchReport>>;
