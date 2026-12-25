import { describe, expect, it } from "vitest";
import { matchCompany, parseCsv, registerRows, sponsorNorm, splitTrading, type Candidate } from "./sponsorRegister";
import { boardSummary, slugCandidates } from "./boardProbe";

const row = (name: string, town = "London", routes = ["Skilled Worker"]): Candidate => {
  const [r] = registerRows(`Organisation Name,Town/City,County,Type & Rating,Route\n"${name}",${town},,Worker (A rating),${routes[0]}\n`);
  return { ...r, id: 1, routes };
};

describe("sponsor register", () => {
  it("reads the CSV, quotes and all, one row per organisation and town", () => {
    expect(parseCsv('a,"b, c","d ""e"""\r\n1,2,3')).toEqual([["a", "b, c", 'd "e"'], ["1", "2", "3"]]);
    const rows = registerRows(
      "﻿Organisation Name,Town/City,County,Type & Rating,Route\n" +
        "Monzo Bank Ltd,London,,Worker (A rating),Skilled Worker\n" +
        "Monzo Bank Ltd,London,,Worker (A rating),Global Business Mobility: Senior or Specialist Worker\n" +
        "Acme Ltd,Croydon,Surrey,Worker (B rating),Skilled Worker\n",
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ norm: "monzo bank", london: true, rating: "A" });
    expect(rows[0].routes).toHaveLength(2);
    expect(rows[1]).toMatchObject({ london: true, rating: "B" });
  });
  it("compares names without the legal wrapper", () => {
    expect(sponsorNorm("Airwallex (UK) Limited")).toBe("airwallex");
    expect(sponsorNorm("ADYEN N.V. LONDON BRANCH")).toBe("adyen");
    expect(sponsorNorm("The Bank of London Ltd")).toBe("bank of london");
    expect(splitTrading("Roofoods Ltd t/a Deliveroo")).toEqual({ legal: "Roofoods Ltd", trading: "Deliveroo" });
  });
  it("matches only when the name and the city agree", () => {
    const london = { id: "monzo", name: "Monzo", cities: ["london"] };
    expect(matchCompany(london, [row("Monzo Bank Ltd")])?.match).toBe("brand");
    expect(matchCompany({ id: "anthropic", name: "Anthropic", cities: ["london"] }, [row("Anthropic Limited")])?.match).toBe("exact");
    expect(matchCompany({ id: "deliveroo", name: "Deliveroo", cities: ["london"] }, [row("Roofoods Ltd t/a Deliveroo")])?.match).toBe("trading");
    expect(matchCompany({ id: "elevenlabs", name: "ElevenLabs", cities: ["london"] }, [row("Eleven Labs Ltd")])?.match).toBe("exact");
    expect(matchCompany(london, [row("Monzo Bank Ltd", "Cardiff")])).toBeNull();
    expect(matchCompany({ id: "apollo", name: "Apollo.io", cities: ["london"] }, [row("Apollo Research AI Ltd")])).toBeNull();
  });
});

describe("finding sponsors' boards", () => {
  it("keeps examples bounded and does not count future dates as fresh", () => {
    const now = Date.UTC(2026, 11, 22);
    const jobs = [-1, 30, 0, 21, 22].map(age => ({ title: String(age), location: "London", postedAt: new Date(now - age * 86400000).toISOString() }));
    const summary = boardSummary(jobs, now);
    expect(summary).toMatchObject({ here: 5, fresh: 2 });
    expect(summary.sample.map(j => j.title)).toEqual(["0", "21", "-1"]);
  });
  it("tries joined, hyphenated and core names", () => {
    expect(slugCandidates("Monzo Bank Ltd")).toEqual(["monzobank", "monzo-bank", "monzo"]);
    expect(slugCandidates("Roofoods Ltd t/a Deliveroo")).toEqual(["deliveroo", "roofoods"]);
  });
  it("counts London, UK-wide and fresh roles", () => {
    const now = Date.parse("2026-10-22T12:00:00Z");
    expect(
      boardSummary(
        [
          { title: "Engineer", location: "London, UK", postedAt: "2026-10-20T00:00:00Z" },
          { title: "Sales", location: "Remote, United Kingdom", postedAt: "2026-08-01T00:00:00Z" },
          { title: "Designer", location: "New York, NY", postedAt: "2026-10-21T00:00:00Z" },
        ],
        now,
      ),
    ).toMatchObject({ board_total: 3, here: 2, fresh: 1 });
  });
});
