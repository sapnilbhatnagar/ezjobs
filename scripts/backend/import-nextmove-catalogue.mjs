import { placeCityOffice } from "../../server/cityMapLayout.ts";
// Public employer metadata only. Never imports candidates, accounts or notes.
import fs from "node:fs/promises";
import { createHash } from "node:crypto";
const input = JSON.parse(
  await fs.readFile("test-results/nextmove-review/geo_companies.json", "utf8"),
);
const boards = JSON.parse(
  await fs.readFile("test-results/nextmove-review/market_boards.json", "utf8"),
);
const domains = new Map(
  boards
    .filter((b) => b.domain)
    .map((b) => [`${b.provider}:${b.slug}`.toLowerCase(), b.domain]),
);
const known = new Set([
  "greenhouse",
  "lever",
  "ashby",
  "workable",
  "smartrecruiters",
  "recruitee",
  "breezy",
]);
const collisions = new Set(["lever:blue", "greenhouse:costar", "lever:esper"]);
const clean = (s) =>
  String(s ?? "")
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[\u2190-\u21ff\u2713\u2714\u2705]/g, "")
    .trim();
const companies = new Map(),
  sources = new Map(),
  offices = new Map();
for (const row of input) {
  if (
    !known.has(row.ats_provider) ||
    !row.ats_slug ||
    collisions.has(`${row.ats_provider}:${row.ats_slug}`)
  )
    continue;
  const fallback = {
    greenhouse: `https://job-boards.greenhouse.io/${row.ats_slug}`,
    ashby: `https://jobs.ashbyhq.com/${row.ats_slug}`,
    lever: `https://jobs.lever.co/${row.ats_slug}`,
    workable: `https://apply.workable.com/${row.ats_slug}`,
    smartrecruiters: `https://careers.smartrecruiters.com/${row.ats_slug}`,
    recruitee: `https://${row.ats_slug}.recruitee.com`,
    breezy: `https://${row.ats_slug}.breezy.hr`,
  }[row.ats_provider];
  const knownDomain = domains.get(
    `${row.ats_provider}:${row.ats_slug}`.toLowerCase(),
  );
  let website =
      row.website || (knownDomain ? `https://${knownDomain}` : fallback),
    domain;
  try {
    const u = new URL(website);
    if (!["http:", "https:"].includes(u.protocol)) continue;
    u.protocol = "https:";
    website = u.href;
    domain = u.hostname.replace(/^www\./, "");
    if (!row.website && !knownDomain)
      domain = `${row.ats_provider}-${row.ats_slug}`;
  } catch {
    continue;
  }
  const id = domain
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 100);
  // Preserve the already-deployed identities and any saved application links.
  const cid =
    domain === "monzo.com"
      ? "monzo"
      : domain === "deliveroo.co.uk" || domain === "deliveroo.com"
        ? "deliveroo"
        : id;
  if (!companies.has(cid))
    companies.set(cid, {
      id: cid,
      name: clean(row.name).slice(0, 180),
      website,
      description: clean(row.about || row.one_liner).slice(0, 5000),
      industry: "",
      brand_color: /^#[0-9a-f]{6}$/i.test(row.brand_color ?? "")
        ? row.brand_color
        : "#f0f0ed",
      brand_ink: "#303634",
      mark: clean(row.name).slice(0, 1),
    });
  const boardId = `${row.ats_provider}:${row.ats_slug}`.toLowerCase();
  if (!sources.has(boardId))
    sources.set(boardId, {
      id: boardId,
      company_id: cid,
      provider: row.ats_provider,
      slug: row.ats_slug,
      provenance:
        "NextMove public employer registry and London geo catalogue, reviewed 2026-10-18",
      identity_status: "curated",
      city_id: "london",
    });
  // Imported address positions are approximate until reverified in EzJobs.
  const officeId = `london-${cid}`;
  const precise =
    row.location_precision === "address" ||
    row.location_precision === "district";
  if (
    !offices.has(officeId) ||
    (precise && offices.get(officeId).location_precision === "city")
  )
    offices.set(officeId, {
      id: officeId,
      company_id: cid,
      city_id: "london",
      area: clean(row.district || "London"),
      address: row.address ? clean(row.address) : null,
      lat: row.lat,
      lng: row.lng,
      location_precision: precise ? "approximate" : "city",
      source_reference:
        "NextMove curated London catalogue, imported 2026-10-18",
    });
}
await fs.writeFile(
  "server/londonRegistry.json",
  JSON.stringify(
    {
      provenance:
        "Public employer metadata from NextMove, excluding all user data. Feed availability must be revalidated by EzJobs.",
      companies: [...companies.values()],
      offices: [...offices.values()].map(placeCityOffice),
      sources: [...sources.values()],
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    companies: companies.size,
    sources: sources.size,
    offices: offices.size,
    metadataHash: createHash("sha256")
      .update(JSON.stringify([...sources.values()]))
      .digest("hex"),
  }),
);
