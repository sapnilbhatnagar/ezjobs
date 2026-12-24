export interface Followed { id: string; label: string; ask: string; search: string }
// A search someone wants to follow, kept while they create an account.
const HELD = "ezjobs.pending-alert", DAY = 86400_000;
export function holdAlert(ask: string) {
  try { localStorage.setItem(HELD, JSON.stringify({ ask, search: location.search, at: Date.now() })); } catch { /* They can press it again. */ }
}
function held(): { ask: string; search: string } | null {
  try {
    const value = JSON.parse(localStorage.getItem(HELD) ?? "null");
    if (value && typeof value.ask === "string" && /^(?:\?[^#]*)?$/.test(value.search) && Date.now() - value.at < DAY) return value;
  } catch { /* Nothing held. */ }
  return null;
}
/** Where sign-in should return to, so the search can be followed there. */
export const heldSearch = () => { const value = held(); return value && "/" + value.search; };
/** True once, on the search that was held. */
export function takeAlert(ask: string) {
  const value = held();
  if (value?.ask !== ask) return false;
  try { localStorage.removeItem(HELD); } catch { /* Private browsing. */ }
  return true;
}
