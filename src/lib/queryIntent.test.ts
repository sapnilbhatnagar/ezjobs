import { describe, expect, it } from "vitest";
import { interpretQuery } from "./queryIntent";

describe("search understanding", () => {
  it("retains places in job searches without overriding a selected city", () => {
    expect(interpretQuery("remote data analyst in London")).toMatchObject({
      city: "london", roleLabel: "Data analyst", workplace: "Remote", keywords: "",
    });
    expect(interpretQuery("frontend jobs in New York")).toMatchObject({ city: "new-york", keywords: "" });
    expect(interpretQuery("product manager jobs in the UK")).toMatchObject({ city: "country:GB", keywords: "" });
    expect(interpretQuery("engineer in the United States").city).toBe("country:US");
    expect(interpretQuery("New York frontend jobs.")).toMatchObject({ city: "new-york", keywords: "" });
    expect(interpretQuery("New Jersey developer").keywords).toBe("new jersey");
    expect(interpretQuery("U.K. product manager jobs").city).toBe("country:GB");
    expect(interpretQuery("US frontend jobs").city).toBe("country:US");
    expect(interpretQuery("join us").city).toBeUndefined();
    expect(interpretQuery("new jobs for developers").keywords).toBe("");
    expect(interpretQuery("healthcare jobs in New Jersey").keywords).toBe("new jersey");
    const explicit = interpretQuery("engineer in London", "berlin");
    expect(explicit.city).toBeUndefined();
    expect(explicit.keywords).toBe("london");
  });
  it("keeps quoted terms literal and never promotes an excluded term to a filter", () => {
    expect(interpretQuery('Remote “data analyst” -senior in London')).toMatchObject({
      roles: [], keywords: '"data analyst" -senior', workplace: "Remote", city: "london",
    });
    expect(interpretQuery('developer -"team lead" -senior')).toMatchObject({ keywords: '-"team lead" -senior', roleLabel: "Software engineer" });
    expect(interpretQuery('developer -"team lead" -senior').senior).toBeUndefined();
    expect(interpretQuery('C# .NET developer in Zürich').keywords).toBe("c# .net zürich");
    expect(interpretQuery('"London"').city).toBeUndefined();
  });
  it("retains the career stage in either order", () => {
    for (const q of ["data analyst internship", "internship data analyst", "data analyst intern"])
      expect(interpretQuery(q)).toMatchObject({ roleLabel: "Data analyst", keywords: "internship" });
    expect(interpretQuery("junior product manager").keywords).toBe("junior");
    expect(interpretQuery("internships").roles).toEqual(["intern"]);
  });
  it("reads a role and drops filler words", () => {
    const q = interpretQuery("product manager jobs");
    expect(q.roleLabel).toBe("Product manager");
    expect(q.roles).toContain("product manag");
    expect(q.keywords).toBe("");
  });
  it("corrects typos and finds a sector", () => {
    const q = interpretQuery("bamnking jobs");
    expect(q.sector).toBe("finance");
    expect(q.corrected).toEqual([["bamnking", "banking"]]);
  });
  it("combines role, sector, work mode, seniority and pay", () => {
    const q = interpretQuery("Senior remote product designer at a fintech over £80k");
    expect(q).toMatchObject({ roleLabel: "Product designer", sector: "finance", workplace: "Remote", senior: true, minSalary: 80000 });
  });
  it("recognises grouped salaries without treating bigger numbers or words as pay", () => {
    expect(interpretQuery("remote over £100,000")).toMatchObject({ keywords: "", minSalary: 100000, workplace: "Remote" });
    expect(interpretQuery("above 90,000+")).toMatchObject({ keywords: "", minSalary: 90000 });
    for (const query of ["1000k", "100kw", "foo80k"]) expect(interpretQuery(query).minSalary).toBeUndefined();
  });
  it("keeps company names as keywords and does not over-correct them", () => {
    expect(interpretQuery("deliveroo").keywords).toBe("deliveroo");
    const q = interpretQuery("data scientist at monzo");
    expect(q.roleLabel).toBe("Data scientist");
    expect(q.keywords).toBe("monzo");
  });
  it("prefers the longer meaning", () => {
    expect(interpretQuery("ai engineer").roleLabel).toBe("Machine learning");
    expect(interpretQuery("ai startups").sector).toBe("ai");
    expect(interpretQuery("head of product").senior).toBeUndefined();
  });
  it("falls back to the words as typed when nothing is understood", () => {
    const q = interpretQuery("kubernetes terraform");
    expect(q.understood).toEqual([]);
    expect(q.keywords).toBe("kubernetes terraform");
  });
  it("only sends safe title prefixes", () => {
    for (const text of ["finance", "marketing", "ux", "people", "machine learning"])
      for (const r of interpretQuery(text).roles) expect(r).toMatch(/^[a-z0-9][a-z0-9 &-]{0,40}$/);
  });
});
