import { describe, expect, it } from "vitest";
import { AFRICA, ASIA, EUROPE, LATIN, MIDDLE_EAST, NORTH, WORLD } from "../shared/jobIndex/reach.ts";
import { boardPlaces, placesOf } from "./jobPlaces.ts";
import { reachOf, roams } from "./remoteReach.ts";

const none = boardPlaces([]), read = (label: string, text = "We build maps.", title = "Engineer") => reachOf(label, (part) => placesOf(part, null, none).length > 0, text, title);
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
  it("is not misled by words about colleagues, perks, forms and pay", () => {
    for (const said of ["We provide a WeWork membership you can use anywhere in the world.", "We collaborate across time zones and are highly async.", "Join 60+ nationalities working across 60+ countries and 13 timezones.", "You must have the right to work for the country you are based.",
      "We encourage qualified candidates from all backgrounds to apply.", "We share salary bands with candidates in the first call.", "Tell us where you're based and the hours you can work.", "If you are located in the EU or UK visit our privacy policy.",
      "For a US-Based hire, base salary for this position will be between $135,000 and $155,000.", "Full benefits include 401k with matching contributions.", "Your current location and time zone"]) expect(read("Remote, Global", said), said).toBe(WORLD);
    for (const said of ["Remote, open to candidates in the United States or Latin America.", "We welcome candidates anywhere between UTC-5 (EST) and UTC+5:30 (IST).", "European timezone work-hours", "Work daily across EU and US time zones", "Available with meaningful US-timezone overlap", "You are based in Germany.",
      "This is a US-based role.", "Live anywhere in Canada.", "Location: Remote within Canada.", "This role is based in the UK.", "You need to be in a time zone close to ours."]) expect(read("Remote, Global", said), said).toBe(0);
    expect(read("Remote - EMEA", "We work across time zones.")).toBe(EUROPE | AFRICA | MIDDLE_EAST);
  });
  it("takes a worldwide choice beside a town, and the title's own words", () => {
    expect(read("Remote, Global; Remote, Ukraine")).toBe(WORLD);
    expect(read("New York, NY; Remote - Global")).toBe(WORLD);
    expect(read("Global; London")).toBe(0);
    expect(read("Remote job", undefined, "AI Researcher (100% remote - Worldwide)")).toBe(WORLD);
    expect(read("Remote job", undefined, "Coordinator (100% remote Worldwide - LATAM timezone)")).toBe(0);
    expect(read("Remote job", undefined, "Account Executive EMEA")).toBe(0);
    expect(read("Remote", "Open to applicants worldwide. We offer a 401(k).")).toBe(0);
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
