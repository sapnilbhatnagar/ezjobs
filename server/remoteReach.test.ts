import { describe, expect, it } from "vitest";
import { AFRICA, ASIA, EUROPE, LATIN, MIDDLE_EAST, NORTH, WORLD } from "../shared/jobIndex/reach.ts";
import { boardPlaces, placesOf } from "./jobPlaces.ts";
import { reachOf, roams } from "./remoteReach.ts";

const none = boardPlaces([]), read = (label: string, text = "We build maps.") => reachOf(label, (part) => placesOf(part, null, none).length > 0, text);
describe("where a remote role is open to", () => {
  it.each([
    ["Remote - EMEA", EUROPE | AFRICA | MIDDLE_EAST], ["Remote, Africa", AFRICA], ["Remote - Americas", LATIN | NORTH], ["LATAM (Remote)", LATIN], ["Remote - APAC", ASIA], ["Germany; EMEA", EUROPE | AFRICA | MIDDLE_EAST], ["UK; Europe", EUROPE],
    ["Remote, Worldwide", WORLD], ["Global", WORLD], ["Global - Remote North America", NORTH],
    // A country, a town or a bare "Remote" opens no region, and an address may start with its continent.
    ["Remote", 0], ["Remote - US", 0], ["South Africa", 0], ["Europe, France, Paris", 0], ["Remote, India", 0], ["EMEA, excluding Egypt", 0], ["International", 0],
  ] as [string, number][])("%s", (label, open) => expect(read(label)).toBe(open));
  it("believes an advert that says anyone may apply, and no other", () => {
    expect(read("Remote", "Applications can come from any country in the world.")).toBe(WORLD);
    expect(read("Remote", "This is a globally remote position.")).toBe(WORLD);
    expect(read("Remote", "We serve customers worldwide.")).toBe(0);
    expect(read("Remote", "Work from anywhere in the world for four weeks a year.")).toBe(0);
    expect(read("Canada; United States", "Work from anywhere in the world.")).toBe(0);
    expect(read("Remote, Worldwide", "You must be based in the United States.")).toBe(0);
    expect(read("Remote, Worldwide", "You must have the right to work in the UK.")).toBe(0);
    expect(read("Remote, Worldwide", "")).toBe(0);
  });
  it("keeps a region the advert repeats, and drops one it narrows", () => {
    expect(read("Remote - EMEA", "You must be based in EMEA.")).toBe(EUROPE | AFRICA | MIDDLE_EAST);
    expect(read("Remote - EMEA", "You must be located in Poland.")).toBe(0);
  });
  it("lists a remote role without a country only when its label names no other place", () => {
    for (const label of ["Remote", "", null, "Fully remote", "Remote - Americas", "Worldwide"]) expect(roams(label)).toBe(true);
    for (const label of ["Head office", "TBD", "Remote, excluding Europe", "Bronx Legal Services"]) expect(roams(label)).toBe(false);
  });
});
