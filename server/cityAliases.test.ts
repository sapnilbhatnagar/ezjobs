import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CITY_ALIASES } from "./cityAliases.ts";

// Migration 043 seeds ezjobs.cities.aliases (for the admin portal's board finder) from the same
// names the collector uses. A name added in one place and not the other would make the portal
// and the collector disagree about which boards hire in a city.
const migration = readFileSync(new URL("../supabase/migrations/202612070043_global_cities.sql", import.meta.url), "utf8");
const seeded = new Map(
  [...migration.matchAll(/^ \('([a-z0-9-]+)','[A-Z]{2}','[^']*(?:''[^']*)*',.*array\[(.*)\]::text\[\]\)/gm)].map((m) => [m[1], [...m[2].matchAll(/'([^']*)'/g)].map((x) => x[1])]),
);

const extension = readFileSync(new URL("../supabase/migrations/202612190088_los_angeles_alias.sql", import.meta.url), "utf8");
const addition = extension.match(/array_append\(aliases,'([^']+)'\)\s+where id='([^']+)'/)!;
seeded.get(addition[2])!.push(addition[1]);

describe("city aliases", () => {
  it("seeds every city of the nine countries", () => {
    expect(seeded.size).toBeGreaterThanOrEqual(80);
  });
  it("matches the collector's names, lower case, for every seeded city", () => {
    for (const [id, names] of Object.entries(CITY_ALIASES)) expect(seeded.get(id), id).toEqual(names.map((n) => n.toLowerCase()));
    for (const [id, names] of seeded) if (names.length) expect(CITY_ALIASES[id], id).toBeDefined();
  });
});
