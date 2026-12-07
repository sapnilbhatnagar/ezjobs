// The facts about one role, shared by the role sheet (app.js) and the role's own page (pages.js),
// so both say exactly the same thing. Every fact is from the board or the posting's own words;
// anything read from the text says so, and pay is only ever as the employer stated it.
import { escapeHtml as h, n, money, payText } from "./data.js";
import { workplaceOf } from "./facets.js";

export const lvlLabel = (index, l) => (l === -1 ? "Mid or not stated" : index.levels[l]);

export function placeWord(r, cityLabel) {
  return r.place ?? (r.office?.precision === "city" ? `${cityLabel}, city-wide` : cityLabel);
}

export function fact(label, value, note = "") {
  return `<div class="fact"><dt>${h(label)}</dt><dd>${value}${note ? `<small>${note}</small>` : ""}</dd></div>`;
}

export function quantile(sortedValues, q) {
  const pos = (sortedValues.length - 1) * q;
  const lo = Math.floor(pos),
    hi = Math.ceil(pos);
  return sortedValues[lo] + (sortedValues[hi] - sortedValues[lo]) * (pos - lo);
}

/** Yearly pay in the city's currency stated by postings of one family in the city. Everywhere,
 *  a role is compared only with roles in its own city, in that city's currency. */
export function statedPeers(index, family, role = null) {
  const cityId = role?.cityId ?? null;
  const currency = (cityId ? role.cityCurrency : index.cityInfo?.currency) ?? "GBP";
  return index.roles.filter((x) => x.read?.pay && x.read.pay.period === "year" && x.read.pay.currency === currency && x.family === family && (!cityId || x.cityId === cityId));
}
const CURRENCY_WORD = { GBP: "pounds", EUR: "euros", USD: "dollars", INR: "rupees" };
const mid = (p) => (p.min + p.max) / 2;

/** Where this role's pay sits among stated pay for the same kind of role, with n. */
export function payContext(r, index) {
  const peers = statedPeers(index, r.family, r);
  const city = r.cityLabel ?? index.cityInfo.label;
  const cur = (r.cityId ? r.cityCurrency : index.cityInfo?.currency) ?? "GBP";
  if (peers.length < 5)
    return `<p class="muted">Too few ${h(city)} ${h(r.familyLabel)} postings state pay to compare: ${n(peers.length)} so far. EzJobs shows pay only as employers state it, never an estimate.</p>`;
  const values = peers.map((x) => mid(x.read.pay)).sort((a, b) => a - b);
  const lo = values[0],
    hi = values[values.length - 1];
  const pos = (v) => `${(((v - lo) / Math.max(1, hi - lo)) * 100).toFixed(1)}%`;
  const own = r.read?.pay && r.read.pay.period === "year" ? mid(r.read.pay) : null;
  return `<div class="paybar" role="img" aria-label="${h(`Stated pay for ${r.familyLabel} roles in ${city}: from ${money(lo, cur)} to ${money(hi, cur)}, middle ${money(quantile(values, 0.5), cur)}, from ${peers.length} postings${own ? `. This role: ${money(own, cur)}` : ""}`)}">
      <span class="paybar-track"></span>
      <span class="paybar-iqr" style="left:${pos(quantile(values, 0.25))};right:calc(100% - ${pos(quantile(values, 0.75))})"></span>
      ${own ? `<span class="paybar-own" style="left:${pos(own)}"></span>` : ""}
    </div>
    <div class="paybar-scale"><span>${money(lo, cur)}</span><span>Middle ${money(quantile(values, 0.5), cur)}</span><span>${money(hi, cur)}</span></div>
    <p class="muted">From ${n(peers.length)} ${h(city)} ${h(r.familyLabel)} postings that state yearly pay in ${CURRENCY_WORD[cur] ?? cur}. The shaded band holds the middle half.</p>`;
}

/** The facts grid. */
export function factsList(r, index) {
  const read = r.read;
  const wp = workplaceOf(r);
  const pay = payText(r);
  const city = r.cityLabel ?? index.cityInfo.label;
  return `<dl class="facts">
      ${fact("Role type", h(r.familyLabel))}
      ${fact("Level", h(lvlLabel(index, r.level)), r.level >= 0 ? "From the title" : "")}
      ${fact("Workplace", h(wp === "Not stated" ? "Not stated" : `${wp}${read?.workplace?.days ? `, ${read.workplace.days} ${read.workplace.days === 1 ? "day" : "days"} a week in the office` : ""}`), r.wp === "Not stated" && wp !== "Not stated" ? "From the posting text" : "")}
      ${fact("Pay", h(pay ? `${pay}${read.pay.ote ? " on-target earnings" : ""}` : r.locked ? "Opens with a pass" : read ? "Not stated" : "Reading the posting"), pay ? "As the employer states it" : "")}
      ${read?.years != null ? fact("Experience asked", h(`${read.years}+ years`), "From the posting text") : ""}
      ${read?.languages?.length ? fact("Languages asked", h(read.languages.join(", "))) : ""}
      ${fact("Place", h(r.office?.precision === "city" ? `${city}, a city-wide position` : placeWord(r, city)), r.office?.precision === "city" ? "The posting names the city, not an office" : "")}
      ${fact(
        "Visa",
        r.company.sponsor
          ? `Licensed sponsor on the Home Office register${read?.visa === "not offered" ? ". The posting says it cannot sponsor this role" : read?.visa === "offered" ? ". The posting says sponsorship is available" : ""}`
          : read?.visa === "not offered"
            ? "The posting says it cannot sponsor"
            : read?.visa === "offered"
              ? "The posting says sponsorship is available"
              : "No sponsor licence found",
        r.company.sponsor ? "A licence means the employer can sponsor; it does not mean this role is sponsored" : "",
      )}
      ${fact("Source", r.locked ? "The employer’s own careers page" : `<a href="${h(r.url)}" target="_blank" rel="noopener">The employer’s own careers page</a>`, "Read by EzJobs, never a recruiter")}
    </dl>`;
}

/** Tools and skills the posting names. */
export function namedList(r) {
  const read = r.read;
  if (!read || (!read.tools.length && !read.skills.length)) return "";
  return `<ul class="named">${read.tools.map((t) => `<li class="named-tool">${h(t)}</li>`).join("")}${read.skills.map((t) => `<li>${h(t)}</li>`).join("")}</ul>`;
}

/** The posting text, as paragraphs. */
export function postingHtml(text) {
  return h(text)
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
    .join("");
}
