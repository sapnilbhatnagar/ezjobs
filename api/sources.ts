import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { sameOrigin, sessionUser, userRpc } from "../server/session.ts";
import { fetchBoard, validBoardSlug, type Provider } from "../server/atsAdapters.ts";
import { collectSources, countryWideRole, matchesLocation } from "../server/sourceWorker.ts";
import { placeInCity } from "../server/cityMapLayout.ts";
import { candidatesFromText, ownHostCandidates, pageName, readPage, unreadableSystems } from "../server/boardDetect.ts";
import { matchCompanies, refreshRegister } from "../server/sponsorRegister.ts";
import { probeSponsors } from "../server/boardProbe.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import { COUNTRIES } from "../server/countries.ts";

/** A city's centre from OpenStreetMap's Nominatim search (one request per administrator action,
 *  within its usage policy), restricted to the country and to cities, towns and their kin. */
async function findCity(name: string, country: string) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ city: name, countrycodes: country.toLowerCase(), format: "jsonv2", limit: "1" }).toString();
  const response = await fetch(url, { headers: { "User-Agent": "EzJobs/1.0 (admin city lookup; https://www.ezjobs.company)" }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) return null;
  const [hit] = (await response.json()) as { lat: string; lon: string }[];
  const lat = Number(hit?.lat), lng = Number(hit?.lon);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

// Job sources for administrators (22 October 2026): read boards now, find and test a board from
// any careers link, and add employers in any city. Listing, switching boards off and on and
// queueing go straight to admin-only database functions; this endpoint is for work that needs
// the collector or the network.
const PROVIDERS: Provider[] = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters", "workday", "recruitee", "breezy", "teamtailor", "bamboohr", "personio"];
// Board ids are provider:slug; a Teamtailor slug may be the employer's own careers host.
const BOARD_ID = /^[a-z]+:[A-Za-z0-9_./-]{1,120}$/;
const DAY = 86_400_000;
interface City {
  id: string;
  name: string;
  lat: number;
  lng: number;
  country_code: string;
}

function board(body: Record<string, unknown>) {
  const provider = String(body.provider ?? "") as Provider;
  const slug = String(body.slug ?? "").trim();
  if (!PROVIDERS.includes(provider) || !validBoardSlug(provider, slug)) throw Error("invalid_board");
  return { provider, slug };
}

/** Every city an administrator may use, public or not, from the admin geography list. */
async function cityById(authorization: string, id: unknown): Promise<City> {
  const countries = await userRpc<{ code: string; cities: Omit<City, "country_code">[] }[]>(authorization, "ezjobs_admin_geographies");
  for (const country of countries)
    for (const city of country.cities)
      if (city.id === String(id ?? "london")) return { ...city, country_code: country.code };
  throw Error("invalid_board");
}

/** What a board would add in a city: its size, the city's roles and the fresh ones, with examples. */
async function testBoard(provider: Provider, slug: string, city: City) {
  const jobs = await fetchBoard(provider, slug, AbortSignal.timeout(20000));
  if (!jobs) return { found: false as const };
  const place = { office_id: city.id, city_id: city.id, name: city.name, country: "", country_code: city.country_code };
  const here = jobs.filter((j) => matchesLocation(j.location, place) || countryWideRole(j.location, city.country_code));
  const fresh = here.filter((j) => j.postedAt && Date.now() - Date.parse(j.postedAt) <= 21 * DAY);
  return {
    found: true as const,
    total: jobs.length,
    city: city.name,
    here: here.length,
    fresh: fresh.length,
    examples: [...fresh, ...here.filter((j) => !fresh.includes(j))].slice(0, 5).map((j) => ({
      title: j.title,
      location: j.location,
      posted: j.postedAt,
    })),
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Use POST." });
    return;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: "Open EzJobs to continue." });
    return;
  }
  try {
    const user = await sessionUser(req);
    if (!user || !(await userRpc<boolean>(user.authorization, "ezjobs_is_admin"))) {
      json(res, 403, { error: "Administrator access only." });
      return;
    }
    const body = await readObject(req, 8192);
    if (body.action === "run") {
      // Read now: queue the chosen boards (or all of them), then read as many as fit this call.
      // Boards left over stay due and the five-minute schedule finishes them.
      const ids = Array.isArray(body.ids) ? body.ids.map(String).slice(0, 60) : undefined;
      if (ids?.some((id) => !BOARD_ID.test(id))) throw Error("invalid_board");
      if (body.queue !== false)
        await userRpc<number>(user.authorization, "ezjobs_admin_queue_sources", { p_ids: ids ?? null });
      json(res, 200, await collectSources({ ids, limit: ids?.length ?? 30, budgetMs: 40000, concurrency: 6 }));
      return;
    }
    if (body.action === "detect") {
      // Any careers link: a board link names its board; a company's own page is read for one.
      const link = String(body.url ?? "").trim().slice(0, 500);
      if (!link) throw Error("invalid_board");
      let candidates = candidatesFromText(link),
        name = "",
        website = "",
        unreadable: string[] = [];
      try {
        // A board link is the board's address, not the employer's site.
        const origin = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).origin;
        if (!candidates.length) website = origin;
      } catch {
        throw Error("invalid_board");
      }
      if (!candidates.length) {
        try {
          const page = await readPage(link);
          candidates = candidatesFromText(page.text);
          if (!candidates.length) candidates = ownHostCandidates(page.text, page.url);
          name = pageName(page.text);
          unreadable = unreadableSystems(page.text + page.url.href);
          website = page.url.origin;
        } catch {
          json(res, 200, { candidates: [], name, website, unreadable, pageRead: false });
          return;
        }
      }
      json(res, 200, { candidates, name, website, unreadable, pageRead: true });
      return;
    }
    if (body.action === "test") {
      const { provider, slug } = board(body);
      json(res, 200, await testBoard(provider, slug, await cityById(user.authorization, body.city)));
      return;
    }
    if (body.action === "add") {
      const city = await cityById(user.authorization, body.city);
      const existing = body.company_id_existing ? String(body.company_id_existing) : null;
      const readable = Boolean(body.provider);
      const target = readable ? board(body) : null;
      const name = String(body.name ?? "").trim().slice(0, 180);
      const tidy = (value: unknown) => {
        let v = String(value ?? "").trim();
        if (!v) return null;
        if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
        return v.replace(/^http:/i, "https:").slice(0, 500);
      };
      const website = tidy(body.website),
        careers = tidy(body.careers_url);
      // Without a website, a readable board's own address stands in.
      if (!existing && (!name || (!website && !readable))) throw Error("invalid_board");
      if (!readable && !careers) throw Error("invalid_board");
      if (target) {
        const preview = await testBoard(target.provider, target.slug, city);
        if (!preview.found) {
          json(res, 422, { error: "That board could not be read. Check the job board and the board name." });
          return;
        }
      }
      const companyId = existing ?? (name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "employer");
      const spot = placeInCity(`${city.id}-${companyId}`, city);
      const added = await userRpc<{ company_id: string; source_id: string | null }>(user.authorization, "ezjobs_admin_add_employer", {
        p: {
          ...(existing ? { company_id_existing: existing } : { name, website, company_id: companyId }),
          ...(target ?? {}),
          careers_url: careers,
          city: city.id,
          lat: spot.lat,
          lng: spot.lng,
        },
      });
      const report = added.source_id ? await collectSources({ ids: [added.source_id], limit: 1, budgetMs: 35000 }) : null;
      // A new employer is matched to the sponsor register straight away (an existing one keeps its match).
      if (!existing)
        await matchCompanies([{ id: added.company_id, name, cities: [city.id] }])
          .then((rows) => serviceRpc("ezjobs_sponsor_set_matches", { p_rows: rows, p_ids: [added.company_id] }))
          .catch(() => undefined);
      if (body.suggestion_id)
        await userRpc(user.authorization, "ezjobs_admin_set_suggestion", { p_id: Number(body.suggestion_id), p_status: "added" }).catch(() => undefined);
      json(res, 200, { added, report });
      return;
    }
    if (body.action === "register") {
      // Load the sponsor register now (it also loads every Monday) and re-match employers.
      json(res, 200, await refreshRegister({ force: body.force === true }));
      return;
    }
    if (body.action === "probe") {
      // Look for more sponsors' job boards while an administrator waits.
      json(res, 200, await probeSponsors({ limit: 16, budgetMs: 40000, concurrency: 10 }));
      return;
    }
    if (body.action === "new_city") {
      // A city by name and country: its position comes from OpenStreetMap's place search, its time
      // zone and currency from the countries EzJobs can read. It starts hidden.
      const name = String(body.name ?? "").trim().slice(0, 60);
      const code = String(body.country ?? "").toUpperCase();
      const country = COUNTRIES[code];
      if (name.length < 2 || !country) throw Error("invalid_board");
      const place = await findCity(name, code);
      if (!place) {
        json(res, 422, { error: `${name} could not be found in ${country.name}. Check the spelling.` });
        return;
      }
      const added = await userRpc(user.authorization, "ezjobs_admin_add_city", {
        p: { name, country_code: code, country: country.name, lat: place.lat, lng: place.lng, timezone: country.timezone, currency: country.currency },
      });
      json(res, 200, { added });
      return;
    }
    if (body.action === "city_boards") {
      // Read every listed board that already hires in a city for that city too.
      const city = await cityById(user.authorization, body.city);
      const found = await userRpc<{ source: string; company_id: string }[]>(user.authorization, "ezjobs_admin_city_candidates", { p_city: city.id });
      const chosen = found.slice(0, 20);
      for (const b of chosen) {
        const spot = placeInCity(`${city.id}-${b.company_id}`, city);
        await userRpc(user.authorization, "ezjobs_admin_add_board_city", { p_source: b.source, p_city: city.id, p_lat: spot.lat, p_lng: spot.lng });
      }
      const report = chosen.length ? await collectSources({ ids: chosen.map((b) => b.source), limit: chosen.length, budgetMs: 40000, concurrency: 6 }) : null;
      json(res, 200, { added: chosen.length, remaining: found.length - chosen.length, report });
      return;
    }
    if (body.action === "add_city") {
      const id = String(body.id ?? "");
      if (!BOARD_ID.test(id)) throw Error("invalid_board");
      const city = await cityById(user.authorization, body.city);
      const companyId = String(body.company_id ?? "x");
      const spot = placeInCity(`${city.id}-${companyId}`, city);
      await userRpc(user.authorization, "ezjobs_admin_add_board_city", { p_source: id, p_city: city.id, p_lat: spot.lat, p_lng: spot.lng });
      json(res, 200, await collectSources({ ids: [id], limit: 1, budgetMs: 40000 }));
      return;
    }
    json(res, 400, { error: "Unknown action." });
  } catch (error) {
    const message = (error as Error).message;
    if (message === "invalid_board" || message === "invalid_body" || error instanceof SyntaxError || /_400$/.test(message)) {
      json(res, 400, { error: "Check the job board, board name, website and city." });
      return;
    }
    if (/_409$/.test(message)) {
      json(res, 409, { error: /add_city_409$/.test(message) ? "That city is already listed." : "That board is already listed." });
      return;
    }
    console.warn(JSON.stringify({ event: "sources_failure", kind: message.slice(0, 80) }));
    json(res, 503, { error: "Job sources could not be reached. Please retry." });
  }
}
