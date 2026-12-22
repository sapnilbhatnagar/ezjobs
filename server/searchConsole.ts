import { SignJWT, importPKCS8 } from "jose";
import { readSearchSnapshot } from "./worldStorage.ts";

const tokenUrl = "https://oauth2.googleapis.com/token";
const site = encodeURIComponent("https://www.ezjobs.company/");
const scope = "https://www.googleapis.com/auth/webmasters.readonly";

async function accessToken(credentials: string, signal: AbortSignal) {
  const { client_email, private_key } = JSON.parse(credentials);
  const key = await importPKCS8(private_key, "RS256");
  const assertion = await new SignJWT({ scope }).setProtectedHeader({ alg: "RS256" })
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

export async function performanceReport(credentials: string) {
  const signal = AbortSignal.timeout(9000);
  const token = await accessToken(credentials, signal);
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

export async function searchReport() {
  const credentials = process.env.GSC_SERVICE_ACCOUNT;
  const [performance, snapshot] = await Promise.all([
    credentials ? performanceReport(credentials)
      .then(totals => ({ status: "connected" as const, totals }))
      .catch((error) => error.message === "google_search_403" ? { status: "denied" as const } : { status: "unavailable" as const }) : { status: "disconnected" as const },
    readSearchSnapshot().catch(() => null),
  ]);
  const fallback = snapshot?.performance;
  const totals = performance.status === "connected" ? performance.totals :
    fallback ? { ...fallback, ctr: 100 * fallback.clicks / fallback.impressions } : null;
  const coverage = snapshot ? { date: snapshot.date, indexed: snapshot.indexed, excluded: snapshot.excluded } : null;
  return { status: performance.status, totals, coverage };
}
export type SearchReport = Awaited<ReturnType<typeof searchReport>>;
