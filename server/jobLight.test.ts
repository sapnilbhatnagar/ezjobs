import { describe, expect, it } from "vitest";
import { classify, families, familyBySlug, indexable, level, senior, titleTeam } from "../shared/jobIndex/titles.ts";
import { boardPlaces } from "./jobPlaces.ts";
import type { SourcedJob } from "./atsAdapters.ts";
import { ENGLISH, isEnglish, lightRole, payInText, shortPreview, textFlags, VISA, PAYS, SOUGHT, statesPay } from "./jobLight.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), none = boardPlaces([]);
const kinds = (title: string) => (classify(title) ?? ["left out"]).map((k) => (typeof k === "number" ? families[k].slug : k));

describe("job titles", () => {
  it.each([
    ["Senior Software Engineer (m/w/d)", "software-engineer"], ["Head of Product Marketing", "product-marketing-manager"], ["Product Manager, Payments", "product-manager"],
    ["Data Engineer II", "data-engineer"], ["Head of Marketing, EMEA", "marketing-manager"], ["Operations Manager", "operations-manager"], ["Registered Accountant", "accountant"],
  ])("files %s under %s", (title, slug) => expect(kinds(title)).toContain(slug));
  it.each(["Warehouse Operative", "Registered Nurse", "Line Cook", "LKW Fahrer (m/w/d)", "Verkäufer in Teilzeit", "Schoonmaker", "Retail Sales Associate - Part Time", "Part Sales Manager – Full Time", "STORE/PRICE INTEGRITY LEAD CLERK", "Customer Assistant - Nights", "Produce Manager", "Front End Entry Level", "Resident Assistant, Memory Care", "HR Business Partner (INTERNAL ONLY)"])("leaves out %s", (title) => expect(indexable(title)).toBe(false));
  it.each(["Frontend Manager", "Front End Engineering Manager", "Store Planner", "General Assistant Manager", "Internal Communications Manager", "Residential Assistant Property Manager", "Merchandising Manager"])("keeps %s", (title) => expect(indexable(title)).toBe(true));
  it("tells technology work from work that shares its words, and leaves stables and shop floors out", () => {
    for (const title of ["Equine Barn Assistant (Part-time, weekends required)", "Garden & Barn Lead", "Selling Team Lead", "Dock Supervisor"]) expect(kinds(title), title).toEqual(["left out"]);
    for (const title of ["Physical Security Specialist", "Social Security Specialist"]) expect(kinds(title), title).not.toContain("security-engineer");
    for (const title of ["Land Development Manager", "Real Estate Development Manager", "Business Development Manager"]) expect(kinds(title), title).not.toContain("engineering-manager");
    expect([kinds("Cyber Security Engineer"), kinds("Software Development Manager")]).toEqual([["security-engineer"], ["engineering-manager"]]);
  });
  it("keeps clinical programmes and market abbreviations out of PHP developer results", () => {
    for (const title of ["Clinical Program Director PHP/IOP", "Program Supervisor (IOP / PHP)", "Specialist Accounting - APAC - PHP, IN, ID"]) {
      expect(kinds(title), title).not.toContain("php-developer");
      expect(kinds(title), title).not.toContain("left out");
    }
    for (const title of ["PHP/JS Developer", "Senior PHP Developer (Patient Engagement)", "PHP / Laravel", "Symfony Engineer", "Laravel Developer"])
      expect(kinds(title), title).toContain("php-developer");
  });
  it("reads level and seniority from the title only", () => {
    expect(["Marketing Intern", "Werkstudent Finance", "Graduate Engineer", "Engineer"].map(level)).toEqual([1, 2, 3, 0]);
    expect([senior("Senior Engineer"), senior("Engineer")]).toEqual([true, false]);
  });
  it("distinguishes a student co-op from French words about cooperation", () => {
    const title = "Développeur.se expert(e) - Tribu RH & Vie Coopérative H/F";
    expect([title, title.normalize("NFD"), "Chargé de coopération"].map(level)).toEqual([0, 0, 0]);
    expect(["Engineering Co-op", "Coop (Summer)", "Stage coopératif", "Stagiaire en coopération"].map(level)).toEqual([1, 1, 1, 1]);
  });
  it("gives every family one of the Directory's five teams", () => {
    for (let i = 0; i < families.length; i++) expect(["Engineering", "Design", "Product", "Marketing", "Operations"]).toContain(titleTeam("", [i]));
    expect(titleTeam("Product Manager", [familyBySlug.get("product-manager")!])).toBe("Product");
    expect(["Marketing Assistant", "Interior Designer", "Test Engineer", "Analyst"].map((t) => titleTeam(t, []))).toEqual(["Marketing", "Design", "Engineering", "Operations"]);
  });
  it("never names a role list after a whole team, which would answer one question twice", () => {
    for (const { name } of families) expect(["engineering", "design", "product", "marketing", "operations"]).not.toContain(name.toLowerCase());
    expect(kinds("Marketing Assistant")).not.toContain("marketing-manager");
  });
});

describe("what an advert says", () => {
  const en = "We are looking for an engineer who will work with our team and help you to build the platform that we have. You will own this for the company.";
  it("recognises an advert written in English", () => {
    expect(isEnglish(en)).toBe(true);
    expect(isEnglish("Wir suchen für unser Team eine Person, die mit uns die Plattform baut und sich auf den Kunden freut. The team.")).toBe(false);
  });
  it("counts visa support only when it is offered and never qualified", () => {
    expect(textFlags(en + " We offer visa sponsorship and relocation support.") & VISA).toBeTruthy();
    expect(textFlags(en + " We are unable to offer visa sponsorship for this role.") & VISA).toBe(0);
    expect(textFlags(en + " Visa sponsorship is not available.") & VISA).toBe(0);
    expect(textFlags(en) & ENGLISH).toBeTruthy();
  });
  it.each([
    ["The base salary range is $120,000 - $150,000 per year.", ["US"], [120000, 150000, "USD"]], ["Pay: $120k to $150k", ["US"], [120000, 150000, "USD"]], ["£45,000 to £55,000 plus benefits", ["GB"], [45000, 55000, "GBP"]],
    ["Gehalt: 60.000 € bis 80.000 €", ["DE"], [60000, 80000, "EUR"]], ["San Francisco: $170,000 - $210,000. Austin: $150,000 - $190,000.", ["US"], [150000, 210000, "USD"]],
  ])("reads stated pay: %s", (text, countries, pay) => expect(payInText(text, countries)).toEqual(pay));
  it.each([
    ["OTE $200,000 - $250,000", ["US"]], ["$25,000 - $40,000 sign-on bonus", ["US"]], ["We manage a budget of $50,000 - $90,000", ["US"]], ["$120,000 - $150,000", ["GB"]], ["Pay is $45,000 - $300,000", ["US"]],
    ["Pay $20 - $30 per hour", ["US"]], ["We grew from 10,000 to 50,000 customers", ["US"]], ["$120,000 - $150,000", []],
  ])("does not guess pay from: %s", (text, countries) => expect(payInText(text, countries)).toBeUndefined());
  it.each([
    "Hourly Pay: $35- $50 in the US", "Salary: €70-90k (base)", "45 000 kr/mån", "Pay Range:\n18 573 zł—23 216 zł PLN", "Up to £60,000 depending on experience", "ab 18,50 € pro Stunde",
    "RAL 30.000 - 35.000 €", "Rémunération : 45 K€ à 55 K€", "£450 per day outside IR35", "Internship stipend: €750 per month", "Compensation Range: $290k - $350k OTE", "Salary: £45,000 + discretionary bonus",
  ])("sees pay in %s", (text) => expect(statesPay(text)).toBe(true));
  it.each([
    "We raised $20m in venture funding", "over $500M in total funding", "£500 learning budget per year", "bis zu 600€ Bonus im Monat", "1.000 EUR Weiterbildungsbudget pro Jahr", "managing a $5,000,000 portfolio per year",
    "401k match up to $5,000 per year", "160€/month for food or nursery", "Benefits im Wert von bis zu 900 € pro Jahr", "each earning a $250,000 equity grant", "deals typically $100K–$300K", "Competitive salary", "Salary: competitive + annual bonus up to €10,000",
  ])("sees no pay in %s", (text) => expect(statesPay(text)).toBe(false));
  it.each([
    "Visa Sponsorship Available: No", "Visa Sponsorship Available\nNo\nMinimum Requirements", "Certain positions may be eligible for visa sponsorship.", "If applicable, we may provide visa sponsorship.",
    "Für diese Rolle können wir leider kein Visa Sponsorship anbieten.", "We are not able to provide\nemployment visa sponsorship for this position.", "Each posting states whether visa sponsorship is available.",
    "Own UK HR compliance, right to work checks and visa sponsorship.", "Partner with legal counsel on visa sponsorship and global mobility.", "Making travel arrangements, visa support where needed.",
  ])("does not read an offer into %s", (text) => expect(textFlags(text) & VISA).toBe(0));
  it.each(["We can sponsor visas.", "This position supports immigration sponsorship.", "Visa sponsorship: Yes, we sponsor visas.", "Relocation support and visa sponsorship where applicable", "We sponsor your work visa and cover relocation"])("reads an offer in %s", (text) => expect(textFlags(text) & VISA).toBe(VISA));
  it("keeps an offer for one country to roles in that country", () => {
    const text = "We can sponsor visas to Germany; for any other country, you need to have existing right to work.";
    expect(textFlags(text, ["DE"]) & VISA).toBe(VISA);
    expect(textFlags(text, ["US"]) & VISA).toBe(0);
  });
  it("ends a preview at a sentence", () => {
    const text = shortPreview("What you will do. " + "You will build and run services for customers across Europe. ".repeat(20));
    expect(text.length).toBeLessThanOrEqual(420);
    expect(text).toMatch(/[.…]$/);
  });
});

describe("light records", () => {
  const job = { externalId: "lever:abc", title: "Software Engineer", location: "Austin, TX", url: "https://jobs.lever.co/acme/abc", postedAt: "2026-12-20T10:00:00Z", jdText: "We are hiring. ".repeat(20) } as never;
  it("reads the pay Ashby keeps in its own field", () => {
    const pay = (salaryText: string, location: string) => lightRole({ ...(job as object), location, salaryText } as never, "ashby", none, now)?.pay;
    expect(pay("£92K – £126K • Offers Equity", "London, UK")).toEqual([92000, 126000, "GBP"]);
    expect(pay("$150K – $200K • Offers Commission • Offers Bonus", "New York, NY")).toEqual([150000, 200000, "USD"]);
    expect(pay("$30 – $40 per hour", "New York, NY")).toBeUndefined();
    expect(pay("£92K – £126K", "New York, NY")).toBeUndefined();
  });
  it("reads pay and visa rules from sections kept apart from the description", () => {
    const more = { ...(job as object), jdText: "We will work with you and the team on software that our customers use for their work.", moreText: "What we offer\nThe salary range is $135,000 - $200,000 per year.\nWe are not able to offer visa sponsorship." } as never;
    expect(lightRole(more, "lever", none, now)).toMatchObject({ pay: [135000, 200000, "USD"], text: expect.not.stringContaining("salary") });
    expect(lightRole(more, "lever", none, now)!.flags & VISA).toBe(0);
  });
  it("notes whether pay was looked for and found", () => {
    const flags = (more: Partial<SourcedJob>) => lightRole({ ...(job as SourcedJob), ...more }, "lever", none, now)!.flags & (PAYS | SOUGHT);
    expect(flags({ jdText: "We build software for hospitals." })).toBe(SOUGHT);
    expect(flags({ jdText: "We build software. Salary: 45 000 kr/mån." })).toBe(SOUGHT | PAYS);
    expect(flags({ jdText: "We build software for hospitals.", salaryText: "SEK 45K – SEK 60K" })).toBe(SOUGHT | PAYS);
    expect(flags({ jdText: "" })).toBe(0);
  });
  it("keeps the site's own preview only when asked", () => {
    const more = { ...(job as object), jdText: "What you will do. " + "You will build and run services for customers across Europe.\n".repeat(40) } as never;
    const long = lightRole(more, "greenhouse", none, now, true)!, brief = lightRole(more, "greenhouse", none, now)!;
    expect(brief.long).toBeUndefined();
    expect(long.text).toBe(brief.text);
    expect(long.text.length).toBeLessThanOrEqual(420);
    expect(long.long!.length).toBeGreaterThan(420);
    expect(long.long!.length).toBeLessThanOrEqual(850);
  });
  it("keeps a dated professional role in a covered place", () => expect(lightRole(job, "lever", none, now)).toMatchObject({ id: "abc", title: "Software Engineer", posted: Date.parse("2026-12-20T10:00:00Z") / 1000 }));
  it.each([["an old date", { postedAt: "2026-06-01T00:00:00Z" }], ["no date", { postedAt: undefined }], ["a future date", { postedAt: "2027-01-10T00:00:00Z" }], ["an unknown place", { location: "Atlantis" }], ["frontline work", { title: "Forklift Driver" }],
    ["a local link", { url: "https://jobs.internal/x" }], ["a link with only a password", { url: "https://:b@jobs.lever.co/x" }],
    ["an insecure link", { url: "http://jobs.lever.co/acme/abc" }], ["a link with credentials", { url: "https://a:b@jobs.lever.co/x" }]])("rejects %s", (_, change) => expect(lightRole({ ...(job as object), ...change } as never, "lever", none, now)).toBeNull());
});
