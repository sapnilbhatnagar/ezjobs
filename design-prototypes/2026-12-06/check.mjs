// Checks for the "straight to roles" prototype. Run with the server up:
//   node design-prototypes/2026-12-06/server.mjs   (in one terminal)
//   node design-prototypes/2026-12-06/check.mjs    (in another)
// Every page at 1440 x 900 and 390 x 844: axe WCAG 2.1 AA, no forbidden glyphs (arrows, chevrons,
// ticks, em dashes) in our own words, no horizontal overflow, no page errors, no Mapbox requests.
// Then the keyboard paths, reduced motion and reduced transparency. Stills go to shots/.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../..");
const require = createRequire(path.join(repo, "package.json"));
const puppeteer = (await import(require.resolve("puppeteer"))).default;
const axePath = require.resolve("axe-core/axe.min.js");
const BASE = process.env.PROTO_URL ?? "http://127.0.0.1:4322";
const SHOTS = path.join(here, "shots");
await fs.mkdir(SHOTS, { recursive: true });

const failures = [];
const notes = [];
const fail = (where, what) => failures.push(`${where}: ${what}`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// One open role with posting text, for the role page.
const index = await (await fetch(`${BASE}/proto/roles?city=london`)).json();
const openRole = index.roles.find((r) => !r.locked && r.families.length) ?? index.roles[0];
const lockedRole = index.roles.find((r) => r.locked && !r.company.locked);

// Product addresses: / for jobs, /map, /company, /job/<id>, /company/<id> (after RemJobs).
const PAGES = [
  ["list", "/"],
  ["filtered", "/?family=software-engineer&work=hybrid"],
  ["map", "/map"],
  ["map-city", "/map?city=london"],
  ["companies", "/company"],
  ["empty", "/?q=zzzz"],
  ["world-list", "/?city=new-york"],
  ["world-map", "/map?city=bengaluru"],
  ["role-page", `/job/${openRole.id}`],
  ["locked-role-page", `/job/${lockedRole?.id ?? openRole.id}`],
  ["company-page", `/company/${openRole.company.id}`],
  ["salaries", "/salaries"],
  ["report", "/report"],
];
const SIZES = [
  ["d", 1440, 900],
  ["m", 390, 844],
];

// Our words only: the employer's own posting text and titles are quoted as published.
const GLYPHS = /[←-⇿➡⟰-⟿⤀-⥿⬀-⬯⭠-⯿‹›«»❮❯〈〉〈〉✓✔☑✅✗✘—]/u;
const EMPLOYER = ".jd, pre, .card-title, .role-title, .sheet-title, .mini strong, .leader span span, .dots-row a, .table-view, .plain span, .company-main span, .tip, title";

const browser = await puppeteer.launch({ headless: true });

async function open(name, url, w, h, { media = [], opening = false } = {}) {
  const page = await browser.newPage();
  // The globe opening plays once per session; every other check starts after it.
  if (!opening) await page.evaluateOnNewDocument(() => sessionStorage.setItem("ezjobs.proto.opened", "1"));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: w < 600 ? 2 : 1, isMobile: w < 600, hasTouch: w < 600 });
  if (media.length) await page.emulateMediaFeatures(media);
  page.on("pageerror", (e) => fail(name, `page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const at = m.location()?.url ?? "";
    // A company with no findable icon answers 404 and falls back to its initial, as in the product.
    if (at.includes("/api/logo")) return;
    fail(name, `console error: ${m.text()} ${at}`);
  });
  page.on("request", (r) => /mapbox/i.test(r.url()) && fail(name, `Mapbox request: ${r.url().slice(0, 80)}`));
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle2", timeout: 90000 });
  if (!opening) {
    await page.waitForFunction(() => !document.querySelector("#cards .skeleton, #main[aria-busy]"), { timeout: 90000 });
    await wait(1600);
  }
  return page;
}

async function audit(page, name) {
  await page.addScriptTag({ path: axePath });
  const result = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`);
  });
  for (const v of result) fail(name, `axe ${v}`);
  const found = await page.evaluate(
    (source, employer) => {
      const re = new RegExp(source, "u");
      const hits = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement?.closest(employer)) continue;
        if (re.test(node.textContent)) hits.push(node.textContent.trim().slice(0, 60));
      }
      // A label may quote an employer's title as published ("Apply for <title>"): our words around it are checked.
      const titles = [...document.querySelectorAll(employer)].map((el) => el.textContent.trim()).filter((t) => t.length > 3);
      const ours = (text) => titles.reduce((t, title) => t.split(title).join(""), text);
      for (const el of document.querySelectorAll("[aria-label],[title],[placeholder],[alt]")) {
        if (el.closest(employer)) continue;
        for (const a of ["aria-label", "title", "placeholder", "alt"]) if (re.test(ours(el.getAttribute(a) ?? ""))) hits.push(`${a}: ${el.getAttribute(a).slice(0, 60)}`);
      }
      for (const el of document.querySelectorAll("body *")) {
        for (const pseudo of ["::before", "::after", "::marker"]) {
          const c = getComputedStyle(el, pseudo).content;
          if (c && c !== "none" && c !== "normal" && re.test(c)) hits.push(`${pseudo} ${c}`);
        }
      }
      return hits;
    },
    GLYPHS.source,
    EMPLOYER,
  );
  for (const g of found) fail(name, `forbidden glyph in "${g}"`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (overflow > 0) fail(name, `${overflow}px horizontal overflow`);
}

async function still(page, file, full = false) {
  await page.screenshot({ path: path.join(SHOTS, `${file}.jpg`), type: "jpeg", quality: 80, fullPage: full });
}

// 1. Every page at both sizes.
for (const [prefix, w, h] of SIZES) {
  for (const [name, url] of PAGES) {
    const where = `${name} ${w}`;
    const page = await open(where, url, w, h);
    await audit(page, where);
    if (!(prefix === "m" && ["filtered", "empty", "companies", "world-map", "locked-role-page", "company-page", "review"].includes(name))) await still(page, `${prefix}-${name}`);
    await page.close();
  }
}

// 2. The role and company sheets, the filters sheet on a phone, and their audits.
{
  const page = await open("role sheet 1440", "/", 1440, 900);
  await page.click("#cards .card-open");
  await wait(2200);
  await audit(page, "role sheet 1440");
  await still(page, "d-role-sheet");
  await page.keyboard.press("Escape");
  await page.click("#cards .co-name");
  await wait(2600);
  await audit(page, "company sheet 1440");
  await still(page, "d-company-sheet");
  await page.close();
}
{
  const page = await open("phone sheets 390", "/", 390, 844);
  await page.tap("#cards .card-open");
  await wait(2200);
  await audit(page, "role sheet 390");
  await still(page, "m-role-sheet");
  await page.keyboard.press("Escape");
  await wait(300);
  await page.tap("[data-open-filters]");
  await wait(700);
  await audit(page, "filters 390");
  await still(page, "m-filters");
  await page.close();
}

// 3. Keyboard.
{
  const name = "keyboard 1440";
  const page = await open(name, "/", 1440, 900);
  const active = () => page.evaluate(() => ({ id: document.activeElement.id, cls: document.activeElement.className, text: document.activeElement.textContent.trim().slice(0, 40), pressed: document.activeElement.getAttribute("aria-pressed") }));
  await page.keyboard.press("Tab");
  if ((await active()).cls !== "skip-link") fail(name, "the skip link is not the first stop");
  // After RemJobs the top bar comes first (mark, Job List, Job Map, links), then the Filters card opens with search.
  let stops = 0;
  while ((await active()).id !== "q" && stops++ < 16) await page.keyboard.press("Tab");
  if ((await active()).id !== "q") fail(name, "search is not reached straight after the top bar");
  const firstCard = await page.evaluate(() => document.querySelector("#q").compareDocumentPosition(document.querySelector("#cards .card-open")) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (!firstCard) fail(name, "search does not come before the roles");
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("/");
  if ((await active()).id !== "q") fail(name, "/ does not focus search");
  await page.focus("#rail .opt:not([disabled])");
  await page.keyboard.press("Space");
  await wait(400);
  const pressed = await page.evaluate(() => document.querySelector("#rail .opt[aria-pressed=true]")?.textContent.trim());
  if (!pressed) fail(name, "Space did not choose a filter");
  if (!/family=/.test(page.url())) fail(name, "the address did not record the filter");
  await page.evaluate(() => document.querySelector("#rail .opt[aria-pressed=true]").focus());
  await page.keyboard.press("Space");
  await wait(400);
  if (await page.evaluate(() => !!document.querySelector("#rail .opt[aria-pressed=true]"))) fail(name, "Space did not clear the filter");
  const roleId = await page.evaluate(() => document.querySelector("#cards .card-open").dataset.open);
  await page.focus("#cards .card-open");
  await page.keyboard.press("Enter");
  await wait(700);
  if ((await active()).id !== "sheet-title") fail(name, "Enter did not open the role with focus on its title");
  await page.keyboard.press("Escape");
  await wait(300);
  if (!(await page.evaluate(() => document.querySelector("#sheet").hidden))) fail(name, "Escape did not close the role");
  if ((await page.evaluate(() => document.activeElement.dataset.open)) !== roleId) fail(name, "focus did not return to the role");
  await page.focus("#cards [data-menu]");
  await page.keyboard.press("Enter");
  await wait(250);
  if ((await page.evaluate(() => document.activeElement.getAttribute("role"))) !== "menuitem") fail(name, "the menu did not take focus");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await wait(200);
  if (!(await page.evaluate(() => document.activeElement.matches("[data-menu]")))) fail(name, "Escape did not return focus from the menu");
  notes.push("Keyboard: skip link, search, /, Space on filters, Enter and Escape on a role, the menu: checked.");
  await page.close();
}
{
  const name = "phone keys 390";
  const page = await open(name, "/", 390, 844);
  await page.evaluate(() => localStorage.clear());
  const id = await page.evaluate(() => document.querySelector("#cards .card-open").dataset.open);
  await page.focus("#cards .card-open");
  await page.keyboard.press("ArrowRight");
  await wait(300);
  const top = await page.evaluate(() => JSON.parse(localStorage.getItem("ezjobs.proto.top") ?? "[]"));
  if (!top.includes(id)) fail(name, "ArrowRight on a role did not make it a Top pick");
  await page.evaluate(() => localStorage.clear());
  notes.push("Phone: ArrowRight on a role title makes it a Top pick, as a right swipe does.");
  await page.close();
}

// 3b. The second revision: the opening, panel handles, the city picker, map filters, themes.
{
  const name = "opening 1440";
  const page = await open(name, "/", 1440, 900, { opening: true });
  await page.waitForSelector("body.is-opening", { timeout: 20000 }).catch(() => fail(name, "the globe opening did not start"));
  await page.waitForFunction(() => document.querySelector(".lmap.is-space") && document.querySelector(".lmap-canvas canvas"), { timeout: 30000 }).catch(() => fail(name, "the globe did not draw"));
  await wait(1800);
  await audit(page, name);
  await still(page, "d-opening");
  if (!(await page.evaluate(() => !!document.querySelector("#opening-skip:not([hidden])") && !document.querySelector("#opening").hidden))) fail(name, "no visible Skip during the opening");
  await page.click("#opening-skip");
  await page.waitForFunction(() => !document.body.classList.contains("is-opening"), { timeout: 15000 }).catch(() => fail(name, "Skip did not end the opening"));
  await wait(2500);
  await still(page, "d-after-opening");
  notes.push("Opening: the globe turns, Skip ends it, and it never plays under reduced motion.");
  await page.close();
}
{
  const name = "panes 1440";
  const page = await open(name, "/map?city=london", 1440, 900);
  const width = () => page.evaluate(() => document.querySelector("#mapside").getBoundingClientRect().width);
  const before = await width();
  await page.focus('[data-pane="panel"]');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await wait(300);
  const wider = await width();
  if (!(wider > before + 20)) fail(name, `ArrowRight on the sidebar handle did not widen it (${before} to ${wider})`);
  await page.keyboard.press("Enter");
  await wait(300);
  if (Math.abs((await width()) - before) > 2) fail(name, "Enter did not return the sidebar to its default width");
  const box = await page.$eval('[data-pane="panel"]', (el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + 300 }; });
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await page.mouse.move(box.x + 60, box.y, { steps: 6 });
  await page.mouse.up();
  await wait(300);
  if (!((await width()) > before + 30)) fail(name, "dragging did not widen the sidebar");
  await page.evaluate(() => localStorage.removeItem("ezjobs.proto.panes"));
  await page.keyboard.press("Enter");
  await page.evaluate(() => document.querySelector("#mapside .mp-card[data-company-open]").click());
  await wait(1600);
  if (!(await page.evaluate(() => !document.querySelector("#sheet").hidden && document.body.classList.contains("has-sheet")))) fail(name, "a company in the sidebar did not open its panel");
  await audit(page, "map company 1440");
  await still(page, "d-map-company");
  // Filter sections open and close with the plus, and Job List / Job Map switch the page.
  const list = await open("sections 1440", "/", 1440, 900);
  await list.click('[data-fx="wp"]');
  await wait(400);
  if (!(await list.evaluate(() => document.querySelector('[data-fx="wp"]').getAttribute("aria-expanded") === "true" && !document.querySelector("#rail-fx-wp").hidden))) fail(name, "Workplace did not open");
  await list.click('.rj-tabs a[data-view="map"]');
  await wait(1500);
  if (!(await list.evaluate(() => location.pathname === "/map" && document.querySelector('.rj-tabs a[aria-current="page"]')?.dataset.view === "map"))) fail(name, "Job Map did not open the map page");
  // Everywhere on Job Map: the product's curved panel lists cities; one opens that city.
  if (!(await list.evaluate(() => document.querySelector("#mapside [data-map-tab=cities]")?.getAttribute("aria-pressed") === "true" && document.querySelectorAll("#mapside .mp-city").length >= 20))) fail(name, "Everywhere did not list the cities in the panel");
  if (!(await list.evaluate(() => getComputedStyle(document.querySelector(".mv-capsule")).display !== "none" && getComputedStyle(document.querySelector("#mapside")).borderRadius === "28px"))) fail(name, "Job Map does not use the product's capsule and curved panel");
  await list.evaluate(() => document.querySelector('#mapside .mp-city[data-go-city="berlin"]').click());
  await list.waitForFunction(() => /city=berlin/.test(location.search) && /Berlin/.test(document.querySelector(".mp-city-btn")?.textContent ?? ""), { timeout: 30000 }).catch(() => fail(name, "a city in the panel did not open"));
  await list.close();
  notes.push("Panels: the map sidebar resizes by keys, Enter and drag; filter sections open with the plus; Job List and Job Map switch pages.");
  await page.close();
}
{
  const name = "cities 1440";
  const page = await open(name, "/", 1440, 900);
  await page.click("#city-change");
  await wait(500);
  const groups = await page.$$eval("#pop .city-groups section:not(.city-all)", (l) => l.map((s) => s.querySelector("h3").textContent));
  if (!(await page.$("#pop [data-go-city=world]"))) fail(name, "the picker has no Everywhere");
  if (groups.length < 9) fail(name, `the city picker shows ${groups.length} countries`);
  await audit(page, "city picker 1440");
  await still(page, "d-city-picker");
  await page.click('#pop [data-go-city="berlin"]');
  await page.waitForFunction(() => /city=berlin/.test(location.search) && /open roles/.test(document.querySelector("#res-head")?.textContent ?? ""), { timeout: 30000 }).catch(() => fail(name, "choosing Berlin did not load it"));
  await wait(3500);
  await audit(page, "berlin 1440");
  await still(page, "d-berlin");
  notes.push(`Cities: the picker groups ${groups.join(", ")}; choosing one flies there and loads its roles.`);
  await page.close();
}
{
  // Job Map keeps the product's Filters button in the search capsule (no pill row over the map).
  const name = "map filters 1440";
  const page = await open(name, "/map?city=london", 1440, 900);
  await page.click("#mv-filters");
  await wait(600);
  if (!(await page.evaluate(() => document.querySelector("#filters-dialog").open && document.querySelectorAll("#filters-body .opt").length > 3))) fail(name, "Filters did not open with its options");
  await page.click("#filters-body .opt:not([disabled])");
  await wait(500);
  await audit(page, name);
  await still(page, "d-map-filter");
  await page.keyboard.press("Escape");
  await wait(400);
  if (!(await page.evaluate(() => !document.querySelector(".mv-filters-n").hidden))) fail(name, "the Filters button does not count the filter chosen");
  await page.close();
}
{
  const name = "night 1440";
  const page = await open(name, "/", 1440, 900);
  await page.click("#appearance-btn");
  await wait(400);
  await audit(page, "appearance 1440");
  await still(page, "d-appearance");
  await page.click('[data-ap="look"][data-value="night"]');
  await wait(2500);
  if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== "night") fail(name, "Night did not apply");
  await page.keyboard.press("Escape");
  await wait(300);
  await audit(page, name);
  await still(page, "d-night");
  await page.evaluate(() => localStorage.removeItem("ezjobs.proto.appearance"));
  notes.push("Themes: the Appearance panel and the Night look pass the same checks.");
  await page.close();
}

// The review page last, once every still it shows exists.
for (const [prefix, w, h] of SIZES) {
  const page = await open(`review ${w}`, "/review", w, h);
  await audit(page, `review ${w}`);
  await still(page, `${prefix}-review`);
  await page.close();
}

// 4. Reduced motion and reduced transparency.
{
  const name = "reduced motion";
  const page = await open(name, "/", 1440, 900, { media: [{ name: "prefers-reduced-motion", value: "reduce" }], opening: true });
  await page.waitForFunction(() => !document.querySelector("#cards .skeleton"), { timeout: 90000 });
  await wait(1200);
  if (await page.evaluate(() => document.body.classList.contains("is-opening"))) fail(name, "the globe opening played under reduced motion");
  const endless = await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations === Infinity && a.playState === "running").map((a) => a.animationName ?? "animation"));
  if (endless.length) fail(name, `endless animations still running: ${endless.join(", ")}`);
  await page.close();
}
{
  // Headless Chrome cannot emulate reduced transparency yet, so read the rules the stylesheets hold.
  const name = "reduced transparency";
  const page = await open(name, "/", 1440, 900);
  const covered = await page.evaluate(() => {
    const seen = new Set();
    for (const sheet of document.styleSheets)
      for (const rule of sheet.cssRules ?? [])
        if (rule instanceof CSSMediaRule && rule.conditionText.includes("prefers-reduced-transparency"))
          for (const inner of rule.cssRules) if (/backdrop-filter:\s*none/.test(inner.cssText)) inner.selectorText.split(",").forEach((s) => seen.add(s.trim()));
    return ["top", "tabbar", "glass"].filter((c) => ![...seen].some((s) => s.includes(`.${c}`)));
  });
  if (covered.length) fail(name, `no solid fallback for: ${covered.join(", ")}`);
  else notes.push("Reduced transparency: the top bar, tab bar and glass controls turn solid (read from the stylesheet rules).");
  await page.close();
}

await browser.close();
console.log(notes.join("\n"));
if (failures.length) {
  console.log(`\n${failures.length} problem(s):\n${failures.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`\nAll checks passed. Stills in ${path.relative(process.cwd(), SHOTS) || SHOTS}.`);
