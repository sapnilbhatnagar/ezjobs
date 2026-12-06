// The pages that would be published for search and sharing (plan C4 and C5): a role's own page,
// a company's own page, pay as employers state it, and the city's week. Same live public data as
// app.html. Nothing locked on Free appears on any of them, and nothing here is estimated.
import { loadCity, loadCities, readPostings, roleText, companySummary, logoTile, icon, escapeHtml as h, n, plural, when, isNew, ago, money, payText, guest, sound } from "./data.js";
import { readPosting } from "./enrich.js";
import { sorted, companiesOf, workplaceOf, slug } from "./facets.js";
import { factsList, namedList, payContext, postingHtml, placeWord, lvlLabel, quantile } from "./facts.js";
import "./appearance.js"; // the reader's colour and look, as in the workspace

const $ = (s, r = document) => r.querySelector(s);
const params = new URLSearchParams(location.search);
// Product paths: /job/<id> and /company/<id>; ?id= still works for old links.
const pathId = decodeURIComponent(location.pathname.split("/")[2] ?? "");
const idParam = () => params.get("id") ?? pathId;
const page = document.body.dataset.page;
const main = $("#main");
const SITE = "https://www.ezjobs.company";
const CHART = "#0891b2"; // one hue for every chart: passes the palette checks on white (dataviz validator)

for (const el of document.querySelectorAll("[data-icon]")) el.innerHTML = icon[el.dataset.icon]?.() ?? "";

let index = null;
boot();

async function boot() {
  const cities = await loadCities();
  const city = cities.find((c) => c.id === (params.get("city") || "london")) ?? cities[0];
  index = await loadCity(city.id);
  index.cityInfo = city;
  for (const a of document.querySelectorAll("[data-city-link]")) a.href = `${a.getAttribute("href").split("?")[0]}${city.id === "london" ? "" : `?city=${city.id}`}`;
  for (const el of document.querySelectorAll("[data-city-name]")) el.textContent = city.label;
  await readPostings(city.id, index.roles);
  const render = { role: rolePage, company: companyPage, salaries: salariesPage, report: reportPage }[page];
  await render();
  main.removeAttribute("aria-busy");
}

const cityQ = () => (index.cityInfo.id === "london" ? "" : `city=${index.cityInfo.id}`);
const withCity = (path, extra = "") => {
  const q = [cityQ(), extra].filter(Boolean).join("&");
  return q ? `${path}?${q}` : path;
};
const tier = (r) => (!r.locked ? 0 : r.company.locked ? 2 : 1);
const roleHref = (r) => withCity(`/job/${encodeURIComponent(r.id)}`);
const companyHref = (c) => withCity(`/company/${encodeURIComponent(c.id)}`);
const familyHref = (f) => withCity("/", `family=${f === -1 ? "other" : slug(index.families[f])}`);

function roleRow(r) {
  const label = tier(r) === 2 ? `A ${r.familyLabel} role` : r.title;
  const inner = `${logoTile(r.company, 30)}<span class="mini-text"><strong>${h(label)}</strong><span>${h(r.company.name)} · ${h(when(r))}</span></span>${r.locked ? `<i class="mini-lock">${icon.lock(13)}<span class="sr-only">Locked on Free</span></i>` : ""}`;
  return `<li>${tier(r) === 2 ? `<a class="mini" href="/review#pricing">${inner}</a>` : `<a class="mini" href="${roleHref(r)}">${inner}</a>`}</li>`;
}

function setMeta(title, description, { noindex = false } = {}) {
  document.title = `${title} · EzJobs prototype`;
  $('meta[name="description"]').setAttribute("content", description);
  if (noindex) {
    const m = document.createElement("meta");
    m.name = "robots";
    m.content = "noindex";
    document.head.append(m);
  }
}

/** The structured data a search engine would read, added to the page and shown for review. */
function structured(data, note) {
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  document.head.append(script);
  const shown = JSON.parse(JSON.stringify(data));
  if (typeof shown.description === "string" && shown.description.length > 160) shown.description = `(the posting’s own text, ${n(data.description.length)} characters)`;
  return `<details class="seo">
      <summary><span class="seo-title">What search engines read on this page</span><span class="seo-toggle" aria-hidden="true"></span></summary>
      <p>${note}</p>
      <pre tabindex="0" aria-label="The markup"><code>${h(JSON.stringify(shown, null, 2))}</code></pre>
    </details>`;
}

/* ---------- A role's own page ---------- */
async function rolePage() {
  const r = index.roles.find((x) => x.id === idParam()) ?? null;
  const city = index.cityInfo.label;
  if (!r) {
    setMeta("This role is no longer listed", "The role has closed or is older than 21 days.", { noindex: true });
    main.innerHTML = `<section class="gone"><h1>This role is no longer listed</h1>
      <p>It has closed, or it was posted more than 21 days ago. EzJobs lists only roles from the last 21 days.</p>
      <a class="btn btn-primary" href="/" data-city-link>See every role in ${h(city)}</a></section>`;
    return;
  }
  if (!r.locked && !r.read) {
    const detail = await roleText(r.id);
    if (detail && !detail.locked) r.read = readPosting(detail, r);
  }
  const lockedCompany = tier(r) === 2;
  const title = lockedCompany ? `A ${r.familyLabel} role in ${city}` : r.title;
  setMeta(lockedCompany ? title : `${r.title} at ${r.company.name}, ${city}`, lockedCompany ? `A ${r.familyLabel} role at a company that opens with a pass.` : `${r.title} at ${r.company.name} in ${city}. ${when(r)}. Apply on the employer’s own site.`, { noindex: lockedCompany });
  const like = sorted(index.roles.filter((x) => x.family === r.family && x.id !== r.id), "newest", new Map()).slice(0, 6);
  const same = sorted(index.roles.filter((x) => x.company.id === r.company.id && x.id !== r.id), "newest", new Map());
  const familyCount = index.roles.filter((x) => x.family === r.family).length;
  const saved = guest.saved.has(r.id);
  const text = r.read?.hasText ? r.read.text : null;
  const pay = payText(r);
  const wp = workplaceOf(r);

  let seo = "";
  if (lockedCompany) {
    seo = `<p class="seo-none">No public page is published for roles at companies locked on Free: there is nothing a search engine could show. This preview exists only inside the workspace.</p>`;
  } else if (!r.locked) {
    const ld = {
      "@context": "https://schema.org/",
      "@type": "JobPosting",
      title: r.title,
      description: text ?? `${r.title} at ${r.company.name}`,
      datePosted: (r.posted ?? r.seen ?? "").slice(0, 10),
      hiringOrganization: { "@type": "Organization", name: r.company.name, ...(r.company.website ? { sameAs: r.company.website } : {}) },
      ...(wp === "Remote" || r.scope === "country"
        ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: index.cityInfo.country === "GB" ? "United Kingdom" : index.cityInfo.country } }
        : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: city, addressCountry: index.cityInfo.country } } }),
      ...(r.read?.pay
        ? { baseSalary: { "@type": "MonetaryAmount", currency: r.read.pay.currency, value: { "@type": "QuantitativeValue", minValue: r.read.pay.min, maxValue: r.read.pay.max, unitText: r.read.pay.period.toUpperCase() } } }
        : {}),
      directApply: false,
      url: `${SITE}/roles/${r.id}`,
    };
    seo = structured(ld, `Job posting markup with only what this page already shows. ${r.read?.pay ? "Pay is included because the employer states it." : "No pay is included: the employer does not state it."} ${r.posted ? "" : "The posting has no date, so the date is when EzJobs first saw it."}`);
  } else {
    seo = `<p class="seo-none">This role is locked on Free, so its page carries no job posting markup: its description and apply link are never published.</p>`;
  }

  main.innerHTML = `
    <nav class="trail" aria-label="Where this role sits">
      <a href="/" data-city-link>Roles in ${h(city)}</a><span aria-hidden="true">·</span><a href="${familyHref(r.family)}">${h(r.familyLabel)}</a>
    </nav>
    <div class="role-grid">
      <article class="role-main">
        <header class="role-head">
          ${logoTile(r.company, 52)}
          <div>
            ${lockedCompany ? `<strong>${h(r.company.name)}</strong>` : `<a class="co-link" href="${companyHref(r.company)}">${h(r.company.name)}</a>`}
            <span>${h(placeWord(r, city))}</span>
          </div>
          ${r.company.sponsor ? `<span class="tag-visa">Visa sponsor</span>` : ""}
        </header>
        <h1 class="role-title">${h(title)}</h1>
        <p class="role-when">${h(when(r))}${isNew(r) ? ` <span class="new">New</span>` : ""}</p>
        ${factsList(r, index)}
        ${namedList(r) ? `<section class="sec"><h2>Named in this posting</h2>${namedList(r)}</section>` : ""}
        <section class="sec"><h2>Pay for ${h(r.familyLabel)} roles in ${h(city)}</h2>${payContext(r, index)}<p class="muted"><a href="/salaries" data-city-link>Every stated salary in ${h(city)}</a></p></section>
        ${
          r.locked
            ? `<section class="sec pass-box"><h2>${icon.lock(16)} The description and apply link open with a pass</h2>
                <p>EzJobs never sends locked text to your browser, so nothing is hidden behind a blur. Passes start at £3.99 a week.</p>
                <a class="btn btn-dark" href="/review#pricing">See passes</a></section>`
            : `<section class="sec"><h2>About the role</h2>${text ? `<div class="jd">${postingHtml(text)}</div>` : `<p class="muted">This board shares no text for the role. Read it on the employer’s site.</p>`}</section>`
        }
        ${like.length ? `<section class="sec"><h2>More ${h(r.familyLabel)} roles in ${h(city)}</h2><ul class="minis">${like.map(roleRow).join("")}</ul><a class="more-link" href="${familyHref(r.family)}">All ${n(familyCount)} ${h(r.familyLabel)} roles</a></section>` : ""}
        ${seo}
      </article>
      <aside class="role-side">
        <div class="side-card">
          ${
            r.locked
              ? `<a class="btn btn-primary btn-block" href="/review#pricing">${icon.lock(16)} Open with a pass</a>`
              : `<a class="btn btn-primary btn-block" href="${h(r.url)}" target="_blank" rel="noopener">Apply on ${h(r.company.name)}’s site</a>`
          }
          <button type="button" class="btn btn-ghost btn-block" id="save" aria-pressed="${saved}">${icon.save(16, saved)} ${saved ? "Saved" : "Save"}</button>
          <ul class="side-facts">
            <li><span>Pay</span><strong>${h(pay ?? (r.locked ? "Opens with a pass" : "Not stated"))}</strong></li>
            <li><span>Workplace</span><strong>${h(wp)}</strong></li>
            <li><span>Level</span><strong>${h(lvlLabel(index, r.level))}</strong></li>
          </ul>
          <p class="side-note">${r.locked ? "A pass opens every description and apply link." : "You apply on the employer’s own site. Opening it never marks the role as applied."}</p>
        </div>
        ${
          lockedCompany
            ? ""
            : `<a class="side-company" href="${companyHref(r.company)}">${logoTile(r.company, 36)}<span><strong>${h(r.company.name)}</strong><span>${plural(same.length + 1, "role")} in ${h(city)}</span></span></a>`
        }
      </aside>
    </div>`;
  $("#save")?.addEventListener("click", (e) => {
    const b = e.currentTarget;
    guest.saved.has(r.id) ? guest.saved.delete(r.id) : (guest.saved.add(r.id), sound.play("save"));
    guest.persist();
    const on = guest.saved.has(r.id);
    b.setAttribute("aria-pressed", String(on));
    b.innerHTML = `${icon.save(16, on)} ${on ? "Saved" : "Save"}`;
  });
}

/* ---------- A company's own page ---------- */
async function companyPage() {
  const id = idParam();
  const roles = sorted(
    index.roles.filter((r) => r.company.id === id),
    "newest",
    new Map(),
  );
  const city = index.cityInfo.label;
  if (!roles.length || id.startsWith("lk-")) {
    setMeta("No public page for this company", "Companies locked on Free have no public page.", { noindex: true });
    main.innerHTML = `<section class="gone"><h1>${roles.length ? "This company opens with a pass" : "This company has no roles listed"}</h1>
      <p>${roles.length ? "Companies locked on Free have no public page: their name, logo and roles open with a pass." : `It has no roles from the last 21 days in ${h(city)}.`}</p>
      <a class="btn btn-primary" href="/" data-city-link>See every role in ${h(city)}</a></section>`;
    return;
  }
  const c = roles[0].company;
  setMeta(`${c.name} jobs in ${city}`, `${plural(roles.length, "role")} at ${c.name} in ${city}, posted in the last 21 days.`);
  const families = Object.entries(roles.reduce((t, r) => ((t[r.familyLabel] = (t[r.familyLabel] ?? 0) + 1), t), {})).sort((a, b) => b[1] - a[1]);
  const max = families[0][1];
  const open = roles.filter((r) => !r.locked).length;
  const pays = roles.filter((r) => payText(r));
  const following = guest.saved.has(`company:${c.id}`);
  const ld = {
    "@context": "https://schema.org/",
    "@type": "Organization",
    name: c.name,
    ...(c.website ? { url: c.website } : {}),
    ...(c.careers ? { sameAs: [c.careers] } : {}),
  };
  main.innerHTML = `
    <nav class="trail" aria-label="Where this company sits"><a href="/" data-city-link>Roles in ${h(city)}</a><span aria-hidden="true">·</span><a href="${withCity("/company")}">Companies</a></nav>
    <header class="co-head">
      ${logoTile(c, 72)}
      <div class="co-head-text">
        <h1>${h(c.name)}</h1>
        <p>${h(placeWord(roles[0], city))}${c.sponsor ? ` · <span class="tag-visa">Visa sponsor</span>` : ""}</p>
      </div>
    </header>
    <ul class="kpis" aria-label="At a glance">
      <li><span>Roles in ${h(city)}</span><strong>${n(roles.length)}</strong></li>
      <li><span>Newest</span><strong>${h(ago(roles[0].when) ?? "")}</strong></li>
      <li><span>Open on Free</span><strong>${n(open)}</strong></li>
      <li><span>State pay</span><strong>${n(pays.length)}</strong></li>
    </ul>
    <div class="co-actions">
      <button type="button" class="btn btn-ghost" id="follow" aria-pressed="${following}">${icon.bell(16)} ${following ? "Following" : "Follow company"}</button>
      ${c.careers ? `<a class="btn btn-ghost" href="${h(c.careers)}" target="_blank" rel="noopener">Job portal</a>` : ""}
      ${c.website ? `<a class="btn btn-ghost" href="${h(c.website)}" target="_blank" rel="noopener">Website</a>` : ""}
    </div>
    <div class="co-grid">
      <section class="sec">
        <h2>Roles · ${n(roles.length)}</h2>
        <ul class="minis">${roles.map(roleRow).join("")}</ul>
        <div id="not-listed"></div>
      </section>
      <aside>
        <section class="sec">
          <h2>Hiring for</h2>
          <ul class="bars" aria-label="Roles by type">
            ${families.map(([f, k]) => `<li><span class="bar-name">${h(f)}</span><span class="bar-track"><i style="width:${((k / max) * 100).toFixed(1)}%"></i></span><b>${n(k)}</b></li>`).join("")}
          </ul>
        </section>
        ${pays.length ? `<section class="sec"><h2>Pay stated here</h2><ul class="plain">${pays.map((r) => `<li><strong>${h(payText(r))}</strong> <span>${h(r.title)}</span></li>`).join("")}</ul></section>` : ""}
        ${c.sponsor ? `<section class="sec"><h2>Visa sponsor licence</h2><p>${h(c.sponsor.name)}${c.sponsor.rating ? `, ${h(c.sponsor.rating)}` : ""}${c.sponsor.routes?.length ? `. Routes: ${h(c.sponsor.routes.join(", "))}` : ""}.</p><p class="muted">From the Home Office register of licensed sponsors. A licence means the employer can sponsor; it does not mean a role is sponsored.</p></section>` : ""}
      </aside>
    </div>
    ${structured(ld, "Organisation markup only. Each open role has its own page with job posting markup; roles locked on Free have none.")}`;
  $("#follow").addEventListener("click", (e) => {
    const key = `company:${c.id}`;
    guest.saved.has(key) ? guest.saved.delete(key) : guest.saved.add(key);
    guest.persist();
    const on = guest.saved.has(key);
    e.currentTarget.setAttribute("aria-pressed", String(on));
    e.currentTarget.innerHTML = `${icon.bell(16)} ${on ? "Following" : "Follow company"}`;
  });
  const summary = await companySummary(index.cityInfo.id, c.id);
  if (summary) {
    const older = Math.max(0, summary.open - summary.fresh);
    const elsewhere = (summary.places ?? []).reduce((t, p) => t + p.count, 0);
    if (older || elsewhere)
      $("#not-listed").innerHTML = `<div class="not-listed"><h3>Not listed on EzJobs</h3>
        <p>${older ? `${plural(older, "older role")} in ${h(city)}, posted more than 21 days ago. ` : ""}${elsewhere ? `${plural(elsewhere, "role")} in other places. ` : ""}${summary.board_total ? `${plural(summary.board_total, "role")} on its board in all.` : ""}</p>
        ${c.careers ? `<a href="${h(c.careers)}" target="_blank" rel="noopener">See them on the job portal</a>` : ""}</div>`;
  }
}

/* ---------- Charts: one hue, thin marks, a tooltip on hover and focus, a table for every chart ---------- */
const tip = document.createElement("div");
tip.className = "tip";
tip.hidden = true;
tip.setAttribute("role", "presentation");
document.body.append(tip);
function showTip(el, value, label) {
  tip.replaceChildren();
  const v = document.createElement("strong");
  v.textContent = value;
  const l = document.createElement("span");
  l.textContent = label;
  tip.append(v, l);
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  tip.style.top = `${Math.max(8, r.top - tip.offsetHeight - 10) + scrollY}px`;
}
function wireTips(host) {
  for (const el of host.querySelectorAll("[data-tip-value]")) {
    const show = () => showTip(el, el.dataset.tipValue, el.dataset.tipLabel);
    el.addEventListener("pointerenter", show);
    el.addEventListener("focus", show);
    el.addEventListener("pointerleave", () => (tip.hidden = true));
    el.addEventListener("blur", () => (tip.hidden = true));
  }
}
function niceMax(v) {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  for (const m of [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10]) if (m * step >= v) return m * step;
  return 10 * step;
}
function tableView(caption, head, rows) {
  return `<details class="table-view"><summary><span>Show the numbers</span><span class="seo-toggle" aria-hidden="true"></span></summary>
    <table><caption class="sr-only">${h(caption)}</caption><thead><tr>${head.map((x, i) => `<th scope="col" ${i ? 'class="num"' : ""}>${h(x)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td class="num">${h(x)}</td>` : `<th scope="row">${h(x)}</th>`)).join("")}</tr>`).join("")}</tbody></table></details>`;
}

/** Columns over a few ordered categories (days), value on the cap. */
function columns(data, { label, width = 640 }) {
  const W = Math.max(280, Math.round(width)),
    H = 230,
    top = 24,
    bottom = 30,
    left = 36;
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const band = (W - left) / data.length;
  const bw = Math.min(24 * 1.6, band * 0.5);
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const ticks = [0, max / 2, max];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${h(label)}">
    ${ticks.map((t) => `<line class="grid" x1="${left}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text class="tick" x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${n(t)}</text>`).join("")}
    ${data
      .map((d, i) => {
        const x = left + band * i + band / 2 - bw / 2;
        const yy = y(d.value);
        const hgt = Math.max(0, H - bottom - yy);
        const r = Math.min(4, hgt);
        const path = hgt ? `M${x},${H - bottom} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${H - bottom} Z` : "";
        return `<g class="mark" tabindex="0" role="img" aria-label="${h(`${d.label}: ${n(d.value)} ${d.unit}`)}" data-tip-value="${h(n(d.value))}" data-tip-label="${h(`${d.unit} · ${d.label}`)}">
          <rect class="hit" x="${left + band * i}" y="${top}" width="${band}" height="${H - top - bottom}"/>
          ${path ? `<path d="${path}" fill="${d.muted ? "#c7c7cc" : CHART}"/>` : ""}
          <text class="cap" x="${x + bw / 2}" y="${yy - 8}" text-anchor="middle">${n(d.value)}</text>
          <text class="tick" x="${x + bw / 2}" y="${H - 10}" text-anchor="middle">${h(d.short)}</text></g>`;
      })
      .join("")}
    <line class="axis" x1="${left}" x2="${W}" y1="${H - bottom}" y2="${H - bottom}"/>
  </svg>`;
}

/** Ranked horizontal bars, value at the tip. HTML, so long names wrap instead of clipping. */
function rankedBars(rows, unit) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return `<div class="bars bars-chart" role="group" aria-label="${h(`New roles by role type`)}">${rows
    .map(
      (r) => `<div class="mark" tabindex="0" role="img" aria-label="${h(`${r.label}: ${n(r.value)} ${unit}`)}" data-tip-value="${h(n(r.value))}" data-tip-label="${h(`${unit} · ${r.label}`)}">
        <span class="bar-name">${h(r.label)}</span><span class="bar-track"><i style="width:${((r.value / max) * 100).toFixed(1)}%;${r.muted ? "background:#c7c7cc" : ""}"></i></span><b>${n(r.value)}</b></div>`,
    )
    .join("")}</div>`;
}

/* ---------- Pay, as employers state it ---------- */
async function salariesPage() {
  const city = index.cityInfo.label;
  setMeta(`Pay in ${city}, as employers state it`, `Stated pay from ${city} job postings in the last 21 days, with the number of postings behind every figure.`);
  const read = index.roles.filter((r) => r.read);
  const stated = read.filter((r) => r.read.pay);
  const yearly = stated.filter((r) => r.read.pay.period === "year" && r.read.pay.currency === (index.cityInfo.currency ?? "GBP"));
  const share = read.length ? Math.round((stated.length / read.length) * 100) : 0;
  const byFamily = new Map();
  for (const r of yearly) {
    const list = byFamily.get(r.family) ?? [];
    list.push(r);
    byFamily.set(r.family, list);
  }
  const fams = [...byFamily.entries()].sort((a, b) => b[1].length - a[1].length);
  const all = yearly.flatMap((r) => [r.read.pay.min, r.read.pay.max]);
  const lo = 0,
    hi = niceMax(Math.max(...all, 50000));
  const x = (v) => `${((v - lo) / (hi - lo)) * 100}%`;
  const ticks = [0, hi / 4, hi / 2, (hi * 3) / 4, hi];

  main.innerHTML = `
    <header class="page-head">
      <p class="label">Salaries · ${h(city)}</p>
      <h1>Pay in ${h(city)}, as employers state it</h1>
      <p class="lede">Only pay written in a posting counts. Nothing here is estimated, and every figure shows how many postings it rests on.</p>
    </header>
    <ul class="kpis">
      <li class="kpi-hero"><span>Open postings that state pay</span><strong>${n(stated.length)} <small>of ${n(read.length)}</small></strong><em>${share}% of the open postings read</em></li>
      <li><span>State yearly pay in pounds</span><strong>${n(yearly.length)}</strong></li>
      <li><span>Role types with a range</span><strong>${n(fams.filter(([, l]) => l.length >= 10).length)}</strong><em>needs 10 postings each</em></li>
    </ul>
    <p class="callout"><strong>Why so few?</strong> Most employers in ${h(city)} do not publish pay, and this prototype reads only the ${n(read.length)} postings that are open on Free. In the product, every posting in the city would be read (plan track B). Decision P4 proposes publishing this page for a city only once 30% of its roles state pay.</p>

    <section class="card checker" aria-labelledby="check-h">
      <h2 id="check-h">Is this offer in range?</h2>
      <form id="check" class="check-form">
        <label><span>Role type</span><select name="family">${fams.map(([f, l]) => `<option value="${f}">${h(f === -1 ? "Other roles" : index.families[f])} (${l.length})</option>`).join("")}<option value="all">Every role type (${yearly.length})</option></select></label>
        <label><span>Yearly pay offered</span><input name="pay" inputmode="numeric" placeholder="65,000" autocomplete="off"></label>
        <button class="btn btn-primary" type="submit">Compare</button>
      </form>
      <p class="check-result" id="check-result" aria-live="polite"></p>
    </section>

    <section class="card" aria-labelledby="dots-h">
      <h2 id="dots-h">Stated yearly pay by role type</h2>
      <p class="muted">Each dot is one posting, at the middle of its stated range; the thin line spans the range. A shaded band (the middle half) appears only for role types with 10 postings or more.</p>
      <div class="dots" role="group" aria-label="Stated yearly pay by role type">
        <div class="dots-axis" aria-hidden="true">${ticks.map((t) => `<span style="left:${x(t)}">${money(t, index.cityInfo.currency)}</span>`).join("")}</div>
        ${fams
          .map(([f, list]) => {
            const label = f === -1 ? "Other roles" : index.families[f];
            const mids = list.map((r) => (r.read.pay.min + r.read.pay.max) / 2).sort((a, b) => a - b);
            const band = list.length >= 10 ? `<i class="dots-band" style="left:${x(quantile(mids, 0.25))};width:calc(${x(quantile(mids, 0.75))} - ${x(quantile(mids, 0.25))})"></i>` : "";
            return `<div class="dots-row">
              <span class="dots-name">${h(label)} <small>n = ${list.length}${list.length < 10 ? ", too few for a range" : ""}</small></span>
              <span class="dots-track">${ticks.map((t) => `<i class="dots-grid" style="left:${x(t)}"></i>`).join("")}${band}
                ${list
                  .map((r) => {
                    const p = r.read.pay;
                    const m = (p.min + p.max) / 2;
                    return `<i class="dots-range" style="left:${x(p.min)};width:calc(${x(p.max)} - ${x(p.min)})"></i><a class="dot mark" href="${roleHref(r)}" style="left:${x(m)}" aria-label="${h(`${r.title} at ${r.company.name}: ${payText(r)}`)}" data-tip-value="${h(payText(r))}" data-tip-label="${h(`${r.title} · ${r.company.name}`)}"></a>`;
                  })
                  .join("")}</span></div>`;
          })
          .join("")}
      </div>
      ${tableView(
        "Every open posting that states pay",
        ["Role", "Company", "Stated pay"],
        stated.map((r) => [r.title, r.company.name, `${payText(r)}${r.read.pay.ote ? " OTE" : ""}`]),
      )}
    </section>`;
  wireTips(main);
  const form = $("#check");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = Number(String(form.pay.value).replace(/[£$€₹,\s]/g, "").replace(/k$/i, "000"));
    const pool = form.family.value === "all" ? yearly : byFamily.get(Number(form.family.value)) ?? [];
    const out = $("#check-result");
    if (!Number.isFinite(value) || value < 10000) return (out.textContent = "Enter a yearly figure in pounds, such as 65,000.");
    const label = form.family.value === "all" ? "postings" : `${form.family.selectedOptions[0].textContent.replace(/ \(\d+\)$/, "")} postings`;
    if (pool.length < 5) return (out.textContent = `Too few ${city} ${label} state pay to compare: ${pool.length} so far. A comparison needs at least 5.`);
    const below = pool.filter((r) => r.read.pay.max < value).length;
    const above = pool.filter((r) => r.read.pay.min > value).length;
    out.textContent = `${money(value, index.cityInfo.currency)} is above the stated range of ${below} and below the stated range of ${above} of ${pool.length} ${city} ${label} that state yearly pay. ${pool.length - below - above} include it.`;
  });
}

/* ---------- The city's week ---------- */
async function reportPage() {
  const city = index.cityInfo.label;
  const DAY = 864e5;
  const zone = "Europe/London";
  const dayKey = (t) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
  const today = dayKey(Date.now());
  const days = Array.from({ length: 7 }, (_, i) => Date.now() - (6 - i) * DAY);
  const week = index.roles.filter((r) => r.ageH < 24 * 7);
  const counts = new Map(days.map((t) => [dayKey(t), 0]));
  for (const r of week) {
    const k = dayKey(Date.parse(r.when));
    if (counts.has(k)) counts.set(k, counts.get(k) + 1);
  }
  const fmt = (t, o) => new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...o }).format(t);
  const series = days.map((t) => ({
    label: `${fmt(t, { weekday: "long", day: "numeric", month: "long" })}${dayKey(t) === today ? " (so far)" : ""}`,
    short: dayKey(t) === today ? "Today" : fmt(t, { weekday: "short" }),
    value: counts.get(dayKey(t)),
    unit: "new roles",
    muted: dayKey(t) === today,
  }));
  setMeta(`${city} this week`, `New roles in ${city} over the last seven days, by day, by role type and by company.`);
  const companies = companiesOf(week).sort((a, b) => b.roles.length - a.roles.length || a.newest.ageH - b.newest.ageH);
  // A public page names only companies open on Free; locked ones are counted, never named.
  const openCos = companies.filter((c) => !c.locked);
  const lockedBusier = companies.slice(0, 12).filter((c) => c.locked).length;
  const famCount = new Map();
  for (const r of week) famCount.set(r.family, (famCount.get(r.family) ?? 0) + 1);
  const famRows = [...famCount.entries()].sort((a, b) => b[1] - a[1]);
  // Ten named role types, then the tail and the titles no family matches, both in grey.
  const named = famRows.filter(([f]) => f !== -1);
  const top = named.slice(0, 10).map(([f, v]) => ({ label: index.families[f], value: v }));
  const rest = named.slice(10).reduce((t, [, v]) => t + v, 0);
  if (rest) top.push({ label: `${named.length - 10} other role types`, value: rest, muted: true });
  if (famCount.get(-1)) top.push({ label: "Titles no role type matches", value: famCount.get(-1), muted: true });
  const workplaceKnown = week.filter((r) => workplaceOf(r) !== "Not stated").length;
  const sponsors = companies.filter((c) => c.sponsor);
  const sponsorRoles = sponsors.reduce((t, c) => t + c.roles.length, 0);
  const first = fmt(days[0], { day: "numeric", month: "long" }),
    last = fmt(days[6], { day: "numeric", month: "long", year: "numeric" });

  main.innerHTML = `
    <header class="page-head">
      <p class="label">This week · ${h(city)}</p>
      <h1>${h(city)} this week</h1>
      <p class="lede">New roles from ${h(first)} to ${h(last)}, from the live catalogue at ${h(fmt(Date.parse(index.builtAt), { hour: "2-digit", minute: "2-digit" }))}. A role counts on the day it was posted, or first seen when it has no date.</p>
    </header>
    <ul class="kpis">
      <li class="kpi-hero"><span>New roles this week</span><strong>${n(week.length)}</strong></li>
      <li><span>Companies hiring</span><strong>${n(companies.length)}</strong></li>
      <li><span>Say where you work</span><strong>${Math.round((workplaceKnown / Math.max(1, week.length)) * 100)}%</strong><em>board or posting text</em></li>
      <li><span>At licensed visa sponsors</span><strong>${n(sponsorRoles)}</strong><em>${plural(sponsors.length, "company", "companies")}</em></li>
    </ul>
    <div class="report-grid">
      <section class="card" aria-labelledby="day-h">
        <h2 id="day-h">New roles by day</h2>
        <p class="muted">Today is still filling up, so it is grey.</p>
        <div data-columns></div>
        ${tableView("New roles by day", ["Day", "New roles"], series.map((d) => [d.label, n(d.value)]))}
      </section>
      <section class="card" aria-labelledby="fam-h">
        <h2 id="fam-h">By role type</h2>
        <p class="muted">The role type comes from the title, using the families EzJobs search already understands.</p>
        ${rankedBars(top, "new roles")}
        ${tableView("New roles by role type", ["Role type", "New roles"], famRows.map(([f, v]) => [f === -1 ? "Other roles" : index.families[f], n(v)]))}
      </section>
    </div>
    <section class="card" aria-labelledby="co-h">
      <h2 id="co-h">Most new roles, among companies open on Free</h2>
      <p class="muted">${lockedBusier ? `${lockedBusier} of the 12 busiest hirers this week open with a pass, so they are counted here but never named.` : "Every one of the busiest hirers this week is open on Free."}</p>
      <ol class="leaders">${openCos
        .slice(0, 12)
        .map(
          (c) => `<li><a class="leader" href="${companyHref(c)}">${logoTile(c, 32)}<span><strong>${h(c.name)}</strong><span>${h(c.roles.some((r) => !r.locked) ? c.roles.find((r) => !r.locked).title : c.roles[0].familyLabel)}</span></span></a><b>${n(c.roles.length)}</b></li>`,
        )
        .join("")}</ol>
    </section>
    <section class="card" aria-labelledby="visa-h">
      <h2 id="visa-h">Licensed visa sponsors hiring this week</h2>
      <p class="muted">Employers on the Home Office register of licensed sponsors. A licence means the employer can sponsor; it does not mean a role is sponsored.</p>
      <ul class="named">${sponsors.filter((c) => !c.locked).map((c) => `<li><a href="${companyHref(c)}">${h(c.name)}</a> · ${n(c.roles.length)}</li>`).join("")}</ul>
    </section>
    <p class="method">In the product, this page would be written once a day from a database snapshot (plan C4), with a short line on what changed since last week and the companies new to EzJobs, from the date each board was first read.</p>`;
  const host = $("[data-columns]");
  const draw = () => {
    host.innerHTML = columns(series, { label: "New roles by day", width: host.clientWidth });
    wireTips(host);
  };
  draw();
  let drawnAt = host.clientWidth;
  new ResizeObserver(() => host.clientWidth !== drawnAt && ((drawnAt = host.clientWidth), draw())).observe(host);
  wireTips(main);
}
