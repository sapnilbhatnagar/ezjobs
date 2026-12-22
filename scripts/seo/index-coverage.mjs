// Copy dates and totals from the verified www property. Performance is optional.
import { readSearchSnapshot, saveSearchSnapshot } from "../../server/worldStorage.ts";
const [date, indexed, excluded, ...totals] = process.argv.slice(2);
if (!date || !indexed || !excluded || ![0,5].includes(totals.length))
  throw Error("Expected YYYY-MM-DD indexed excluded [start end clicks impressions position]");
const [start, end, clicks, impressions, position] = totals;
await saveSearchSnapshot({
  date, indexed: Number(indexed), excluded: Number(excluded),
  performance: totals.length ? { start, end, clicks: Number(clicks), impressions: Number(impressions), position: Number(position) } : undefined,
});
console.log(await readSearchSnapshot());
