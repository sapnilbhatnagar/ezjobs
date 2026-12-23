// UI values are in days. The URL and SQL use "hour" to avoid floating point intervals.
export const LAST_HOUR = 0.041666666666666664;
export const DEFAULT_POSTED = 45;
/** The Directory, its statistics and every published count cover this many days. */
export const FRESH_DAYS = 21;
/** The oldest open adverts the job index holds. Only a search that asks for them shows any older than DEFAULT_POSTED. */
export const OLDEST_POSTED = 180;
export const POSTED_WINDOWS = [
  { days: OLDEST_POSTED, label: "Last 6 months" },
  { days: DEFAULT_POSTED, label: "Last 45 days" },
  { days: 30, label: "Last 30 days" },
  { days: 21, label: "Last 21 days" },
  { days: 14, label: "Last 14 days" },
  { days: 7, label: "Last 7 days" },
  { days: 3, label: "Last 3 days" },
  { days: 1, label: "Last 24 hours" },
  { days: LAST_HOUR, label: "Last hour" },
] as const;
export type PostedWindow = (typeof POSTED_WINDOWS)[number]["days"];
export const postedParam = (days: PostedWindow) => days === LAST_HOUR ? "hour" : String(days);
export function parsePosted(value: string | null): PostedWindow {
  return POSTED_WINDOWS.find(o => postedParam(o.days) === value || String(o.days) === value)?.days ?? DEFAULT_POSTED;
}
