import { useCallback, useEffect, useState } from "react";
import { Button, MenuItem, TextField } from "@mui/material";
import { rpc } from "../lib/backend";
import { COUNTRIES } from "../../server/countries";
import { sourcesFetch } from "./AdminSources";
import Spinner from "./Spinner";

// Cities for administrators (10 November 2026). EzJobs is jobs on a map, not one city: add a city,
// read the listed boards that already hire there, check its roles, then make it public. A hidden
// city is collected but not shown to visitors.

interface City {
  id: string;
  name: string;
  public: boolean;
  companies: number;
  boards: number;
  fresh: number;
  candidates: number;
}
interface Country {
  code: string;
  name: string;
  public: boolean;
  cities: City[];
}
const n = (v: number) => v.toLocaleString("en-GB");
const COUNTRY_OPTIONS = Object.entries(COUNTRIES)
  .map(([code, c]) => ({ code, name: c.name }))
  .sort((a, b) => a.name.localeCompare(b.name));

export default function AdminCities() {
  const [geo, setGeo] = useState<Country[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState<string | null>(null),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [form, setForm] = useState({ name: "", country: "GB" });

  const load = useCallback(
    () =>
      rpc<Country[]>("ezjobs_admin_geographies")
        .then((g) => {
          setGeo(g);
          setError("");
        })
        .catch((e) => setError((e as Error).message)),
    [],
  );
  useEffect(() => void load(), [load]);
  const note = (id: string, text: string) => setNotes((m) => ({ ...m, [id]: text }));

  async function setPublic(city: City, on: boolean) {
    setBusy(city.id);
    try {
      await rpc("ezjobs_admin_set_city", { p_city: city.id, p_public: on });
      note(city.id, on ? "Public: visitors can choose it on the map." : "Hidden: still collected, not shown.");
      await load();
    } catch (e) {
      note(city.id, (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function readBoards(city: City) {
    setBusy(city.id);
    note(city.id, "Reading the boards that hire here...");
    try {
      const r: { added: number; remaining: number; report: { outcomes: { status: string }[] } | null } = await sourcesFetch({ action: "city_boards", city: city.id });
      const ok = r.report?.outcomes.filter((o) => o.status !== "failed").length ?? 0;
      note(city.id, `${n(r.added)} boards now read for ${city.name} (${n(ok)} read just now)${r.remaining ? `, ${n(r.remaining)} more to go: press again` : ""}.`);
      await load();
    } catch (e) {
      note(city.id, (e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function addCity(e: React.FormEvent) {
    e.preventDefault();
    setBusy("new");
    note("new", "");
    try {
      const r: { added: { name: string } } = await sourcesFetch({ action: "new_city", name: form.name.trim(), country: form.country });
      note("new", `${r.added.name} added, hidden. Read its boards, then make it public.`);
      setForm((f) => ({ ...f, name: "" }));
      await load();
    } catch (err) {
      note("new", (err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const cities = (geo ?? []).flatMap((c) => c.cities.map((city) => ({ ...city, country: c.name })));
  cities.sort((a, b) => Number(b.public) - Number(a.public) || b.fresh - a.fresh || a.name.localeCompare(b.name));
  return (
    <section className="admin-card admin-cities" id="cities" aria-labelledby="cities-title">
      <div className="admin-card-head">
        <h2 id="cities-title">Cities</h2>
        <p className="sources-lead">
          Add a city, read the listed boards that already hire there, then make it public. Employers that only hire in a new city are added in Job sources below.
        </p>
      </div>
      {error && (
        <p role="alert" className="paywall-error">
          {error}
        </p>
      )}
      {!geo && !error ? (
        <div className="admin-empty small">
          <Spinner size={24} label="Loading cities" />
        </div>
      ) : (
        <ul className="cities-list">
          {cities.map((c) => (
            <li key={c.id} aria-busy={busy === c.id}>
              <div className="cities-name">
                <strong>{c.name}</strong>
                <span>{c.country}</span>
              </div>
              <div className="cities-figures">
                <span>
                  <strong>{n(c.fresh)}</strong> fresh roles
                </span>
                <span>
                  <strong>{n(c.companies)}</strong> employers
                </span>
                <span>
                  <strong>{n(c.boards)}</strong> boards
                </span>
              </div>
              <div className="cities-actions">
                {c.candidates > 0 && (
                  <Button size="small" variant="outlined" disabled={!!busy} onClick={() => void readBoards(c)}>
                    Read {n(c.candidates)} {c.candidates === 1 ? "board" : "boards"} hiring here
                  </Button>
                )}
                <div className="admin-segment" role="radiogroup" aria-label={`${c.name} on the map`}>
                  {(
                    [
                      [true, "Public"],
                      [false, "Hidden"],
                    ] as const
                  ).map(([on, label]) => (
                    <button key={label} role="radio" aria-checked={c.public === on} disabled={!!busy} onClick={() => c.public !== on && void setPublic(c, on)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {notes[c.id] && (
                <p className="cities-note" role="status">
                  {notes[c.id]}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="cities-add" onSubmit={addCity}>
        <TextField label="New city" required value={form.name} inputProps={{ maxLength: 60 }} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField select label="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
          {COUNTRY_OPTIONS.map((c) => (
            <MenuItem key={c.code} value={c.code}>
              {c.name}
            </MenuItem>
          ))}
        </TextField>
        <Button type="submit" variant="contained" disabled={!!busy || form.name.trim().length < 2}>
          {busy === "new" ? <Spinner size={16} label="Adding city" /> : "Add city"}
        </Button>
        {notes.new && (
          <p className="cities-note" role="status">
            {notes.new}
          </p>
        )}
      </form>
    </section>
  );
}
