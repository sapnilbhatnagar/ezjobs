/** Bing's own figures for one day. */
export type BingDay = {
  date: string; held?: number; opened?: number; links?: number; shown?: number; clicks?: number;
  errors?: number; robots?: number; http4xx?: number; http5xx?: number;
};

/** Bing publishes crawl and traffic data separately. A reported zero is a measurement. */
export function bingReport(rows: BingDay[]) {
  const byDate = new Map<string, BingDay>();
  for (const row of rows) {
    if (!/^\d{4}-\d\d-\d\d$/.test(row.date) || !Number.isFinite(Date.parse(row.date)) ||
        new Date(row.date).toISOString().slice(0, 10) !== row.date) continue;
    const day = byDate.get(row.date) ?? { date: row.date };
    for (const key of ["held", "opened", "links", "shown", "clicks", "errors", "robots", "http4xx", "http5xx"] as const) {
      const value = row[key];
      if (value !== undefined && Number.isSafeInteger(value) && value >= 0) day[key] = value;
    }
    if (Object.keys(day).length > 1) byDate.set(day.date, day);
  }
  const days = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-28);
  const snapshots = days.filter(day => day.held !== undefined);
  const latest = snapshots.at(-1), previous = snapshots.at(-2);
  const change = latest && previous ? { since: previous.date, difference: latest.held! - previous.held! } : null;
  const totals = (key: "shown" | "clicks") => {
    const reported = days.filter(day => day[key] !== undefined);
    return reported.length ? {
      start: reported[0].date, end: reported.at(-1)!.date, days: reported.length,
      total: reported.reduce((sum, day) => sum + day[key]!, 0),
    } : null;
  };
  return { days, latest, change, impressions: totals("shown"), clicks: totals("clicks") };
}
