import { describe, expect, it } from "vitest";
import { interpretQuery } from "./queryIntent";

describe("search understanding", () => {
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
