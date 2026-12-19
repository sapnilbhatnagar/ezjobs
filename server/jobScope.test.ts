import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { professionalRole, roleExclusions } from "../shared/jobScope.ts";

it("mirrors the database title rules used by the public catalogue", () => {
  const migration = readFileSync(
    new URL(
      "../supabase/migrations/202612190090_professional_roles.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const expected = roleExclusions
    .map((pattern) => pattern.source.replaceAll("\\b", "\\y"))
    .join("|");
  expect(migration.split("$pattern$")[1]).toEqual(expected);
});
it("filters frontline work by title across industries", () => {
  for (const title of [
    "Security Guard",
    "Part -time Security officer- Buckhead",
    "Loss Prevention Agent",
    "Maintenance Technician",
    "Last Mile Driver (Austin)",
    "Truck Driver",
    "Office Cleaner",
    "Warehouse Associate",
    "General Application",
    "Barista | Boston",
    "Kitchen Assistant",
    "Cashier",
  ])
    expect(professionalRole(title), title).toBe(false);
});
it("retains professional and commercial jobs at those same employers", () => {
  for (const title of [
    "Marketing Manager",
    "Senior Financial Analyst",
    "Sales Executive",
    "Account Manager: Retail Security",
    "Delivery Lead",
    "Driver Software Engineer",
    "Data Warehouse Engineer",
    "Engineering Manager, Retail",
    "APAC Regional Information Security Officer",
    "Vehicle Driver Experience Product Manager",
    "Security Officer - Classified Information",
    "Cleaner Energy Analyst",
    "Payroll Administrator, Part-Time",
    "Mechanical Engineer",
  ])
    expect(professionalRole(title), title).toBe(true);
});
