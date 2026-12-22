import { describe, expect, it } from "vitest";
import { classify, families, familyBySlug, indexable, level, senior, titleTeam } from "../shared/jobIndex/titles.ts";
import { boardPlaces } from "./jobPlaces.ts";
import { ENGLISH, isEnglish, lightRole, payInText, shortPreview, textFlags, VISA } from "./jobLight.ts";

const now = Date.parse("2026-12-22T09:00:00Z"), none = boardPlaces([]);
const kinds = (title: string) => (classify(title) ?? ["left out"]).map((k) => (typeof k === "number" ? families[k].slug : k));

describe("job titles", () => {
  it.each([
    ["Senior Software Engineer (m/w/d)", "software-engineer"], ["Head of Product Marketing", "product-marketing-manager"], ["Product Manager, Payments", "product-manager"],
    ["Data Engineer II", "data-engineer"], ["Head of Marketing, EMEA", "marketing-manager"], ["Operations Manager", "operations-manager"], ["Registered Accountant", "accountant"],
  ])("files %s under %s", (title, slug) => expect(kinds(title)).toContain(slug));
  it.each(["Warehouse Operative", "Registered Nurse", "Line Cook", "LKW Fahrer (m/w/d)", "Verkäufer in Teilzeit", "Schoonmaker", "Retail Sales Associate - Part Time"])("leaves out %s", (title) => expect(indexable(title)).toBe(false));
  it("reads level and seniority from the title only", () => {
    expect(["Marketing Intern", "Werkstudent Finance", "Graduate Engineer", "Engineer"].map(level)).toEqual([1, 2, 3, 0]);
    expect([senior("Senior Engineer"), senior("Engineer")]).toEqual([true, false]);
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
  it("ends a preview at a sentence", () => {
    const text = shortPreview("What you will do. " + "You will build and run services for customers across Europe. ".repeat(20));
    expect(text.length).toBeLessThanOrEqual(420);
    expect(text).toMatch(/[.…]$/);
  });
});

describe("light records", () => {
  const job = { externalId: "lever:abc", title: "Software Engineer", location: "Austin, TX", url: "https://jobs.lever.co/acme/abc", postedAt: "2026-12-20T10:00:00Z", jdText: "We are hiring. ".repeat(20) } as never;
  it("keeps a dated professional role in a covered place", () => expect(lightRole(job, "lever", none, now)).toMatchObject({ id: "abc", title: "Software Engineer", posted: Date.parse("2026-12-20T10:00:00Z") / 1000 }));
  it.each([["an old date", { postedAt: "2026-11-01T00:00:00Z" }], ["no date", { postedAt: undefined }], ["a future date", { postedAt: "2027-01-10T00:00:00Z" }], ["an unknown place", { location: "Atlantis" }], ["frontline work", { title: "Forklift Driver" }],
    ["an insecure link", { url: "http://jobs.lever.co/acme/abc" }], ["a link with credentials", { url: "https://a:b@jobs.lever.co/x" }]])("rejects %s", (_, change) => expect(lightRole({ ...(job as object), ...change } as never, "lever", none, now)).toBeNull());
});
