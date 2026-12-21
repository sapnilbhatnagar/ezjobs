export interface Visual {
  label: string;
  value: string;
  caption: string;
  date: string;
}
export interface Proposal {
  id: string;
  channel: "Reddit" | "LinkedIn" | "Outreach" | "Article";
  target: string;
  destination: string;
  evidence: string;
  reason: string;
  title: string;
  body: string;
  visual?: Visual | null;
}
export interface Review extends Proposal {
  revision: number;
  status: "pending" | "approved" | "skipped" | "published";
  result: string | null;
  created: string;
  decided: string | null;
}
export interface DailyReport {
  total: number | null;
  added: number;
  removed: number;
  received: number;
  checked: string[];
  problems: string[];
  topics: {path: string; term: string; count: number; employers: number}[];
}
export interface Marketing {
  items: Review[];
  days: { day: string; checked: string; report: DailyReport }[];
}
export const site = "https://www.ezjobs.company";
export function publicLink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !!url.hostname;
  } catch { return false; }
}
export function threadId(item: Proposal) {
  if (item.channel !== "Reddit") return;
  const match = /^https:\/\/www\.reddit\.com\/(r\/[a-zA-Z0-9_]+)\/comments\/([a-z0-9]{5,12})\/(?:[a-zA-Z0-9_-]+\/)?$/.exec(item.destination);
  return match && match[1] === item.target ? match[2] : undefined;
}
export function composer(item: Proposal) {
  if (item.channel !== "Reddit") return item.destination;
  if (!/^https:\/\/www\.reddit\.com\/r\/[a-zA-Z0-9_]+\/submit\/$/.test(item.destination)) return item.destination;
  const query = new URLSearchParams({type:"TEXT", title:item.title, text:item.body, selftext:"true"});
  return item.destination + "?" + query;
}
