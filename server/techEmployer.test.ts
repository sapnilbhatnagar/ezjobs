import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { forPostgres, IT_TITLE, OTHER_TITLE, TECH_TITLE, techTitle } from "../shared/techTitles.ts";
import { lightRole, toldOf } from "./jobLight.ts";
import { boardPlaces } from "./jobPlaces.ts";
import { reviewedTech, techEmployer, techWords } from "./techEmployer.ts";

describe("technology titles", () => {
  it.each(["Senior Software Engineer (m/w/d)", "Softwareentwickler Java", "AI Product Manager", "Data Scientist", "IT Support Analyst", "Leiter IT", "UX Designer", "Machine Learning Engineer II", "Salesforce Administrator", "Cyber Security Analyst", ".NET Developer", "C++ Programmer", "DevOps Lead", "Chief Technology Officer"])(
    "counts %s", (title) => expect(techTitle(title)).toBe(true));
  it.each(["Business Development Manager", "Is it you? Barn Assistant", "Commercial Roofing Project Manager", "Senior Electrical Superintendent, Texas", "Housing Specialist", "HVAC Controls Engineer", "Physical Security Manager", "Account Executive DE/IT/FR", "Sports Manager", "Landscape Architect", "Learning and Development Specialist"])(
    "does not count %s", (title) => expect(techTitle(title)).toBe(false));
  it("keeps the database on the same patterns", () => {
    const sql = readFileSync("supabase/migrations/202612231300_tech_first.sql", "utf8");
    for (const [name, pattern] of Object.entries({ TECH_TITLE, OTHER_TITLE, IT_TITLE })) expect(sql.includes(`'${forPostgres(pattern)}'`), name).toBe(true);
  });
});

describe("technology employers", () => {
  const firm = (name: string, system: string, titles: string[], words: number[]) => techEmployer({ name, systems: [system], titles, words });
  it("weighs what an employer hires for, how it describes itself and its name", () => {
    expect(firm("Orbit", "ashby", ["Account Executive", "Software Engineer"], [3, 4])).toBe(true);
    expect(firm("Northwind Software", "workday", ["Office Manager"], [1])).toBe(true);
    expect(firm("Prairie Roofing", "paylocity", ["Commercial Roofing Project Manager"], [0])).toBe(false);
    expect(firm("City of Leeds", "workday", ["IT Support Analyst", "Housing Manager", "Social Worker", "Planner"], [0, 0, 0])).toBe(false);
    expect(firm("Mercy Hospital", "greenhouse", ["Finance Manager"], [1])).toBe(false);
  });
  it("counts each technology word of an advert once and remembers it with the role", () => {
    const advert = "We are a SaaS company. Our software runs in the cloud. More software, more cloud, and an API.";
    expect(techWords(advert)).toBe(4);
    const role = (jdText: string) => lightRole({ externalId: "lever:a", title: "Office Manager", location: "Austin, TX", url: "https://jobs.lever.co/acme/a", postedAt: "2026-12-20T10:00:00Z", jdText } as never, "lever", boardPlaces([]), Date.parse("2026-12-22T09:00:00Z"))!;
    expect(toldOf(role(advert).flags)).toBe(4);
    expect(toldOf(role("We look after homes for older people in Texas.").flags)).toBe(0);
    expect(toldOf(role("").flags)).toBeUndefined();
  });
  it("reads a person's answers and nothing else", () => {
    expect([...reviewedTech("# Read by name\nopenai  # OpenAI\n-prairie-roofing  # Prairie Roofing\nnot a line\n")]).toEqual([["openai", true], ["prairie-roofing", false]]);
    const read = reviewedTech(readFileSync("scripts/index/tech.txt", "utf8"));
    expect(read.size).toBeGreaterThan(1900);
    expect([read.get("openai"), read.get("anthropic"), read.get("spacex")]).toEqual([true, true, true]);
  });
});
