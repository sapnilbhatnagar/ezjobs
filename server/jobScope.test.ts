import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { professionalRole, roleExclusions } from "../shared/jobScope.ts";

it("mirrors the database title rules used by the public catalogue", () => {
  const migration = readFileSync(
    new URL(
      "../supabase/migrations/202612210124_frontline_languages.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const expected = roleExclusions
    .map((pattern) => pattern.source.replaceAll("\\b", "\\y"))
    .join("|");
  expect(migration.split("$pattern$")[1]).toEqual(expected);
});
it("rejects exact placeholder titles while keeping professional testing roles", () => {
  for (const title of ["Test job", "TEST", "Dummy", " Dummy   Position ", "Test Role", "Dummy Job Posting"])
    expect(professionalRole(title), title).toBe(false);
  for (const title of ["Test Engineer", "Test Analyst", "Senior Software Engineer in Test", "Test Pilot"])
    expect(professionalRole(title), title).toBe(true);
});
it("filters frontline work by title across industries", () => {
  for (const title of [
    "Security Guard",
    "Evergreen - Security Officer – Miami Downtown, FL",
    "Gate Security Officer",
    "Lobby / Mobile Security Officer",
    "Security Officer Road Supervisor",
    "Unarmed Security Rover Guard",
    "Regional CDL Delivery Driver",
    "District Heavy Equipment CDL Driver",
    "Non-CDL Delivery Driver",
    "Reach Truck Driver",
    "Porter, Part-Time",
    "Temporary Porter",
    "Workplace Porter",
    "Plant Care Technician",
    "Site Labourer",
    "Labourer / Trainee Busbar Fabricator",
    "PAINT SPRAYER",
    "Electrical Control Panel Technician",
    "Sous Chef",
    "Breakfast Chef",
    "Night Shift Warehouse Returns Associate (Temp to perm)",
    "Part -time Security officer- Buckhead",
    "Loss Prevention Agent",
    "Maintenance Technician",
    "Last Mile Driver (Austin)",
    "Truck Driver",
    "Office Cleaner",
    "Warehouse Associate",
    "Account Director - Future Opening",
    "Senior Designer (Future Opportunities)",
    "Embedded Software Engineer-PIPELINE",
    "PIPELINE - Sales Executive",
    "Recruitment Pipeline",
    "Female Live-in Care Assistant",
    "Reablement Support Worker - Croydon",
    "Complex Care Support Worker - Scotland",
    "PRN Phlebotomist",
    "Sales & Service Lead - Chatswood Chase",
    "Packaging Specialist - 1st Shift",
    "Sales Associate, Part-Time - Vancouver",
    "Field Installation Specialist",
    "Temporary Structure Installer",
    "Warehouse Labourer",
    "Field Technician - Preventative Maintenance",
    "General Application",
    "Barista | Boston",
    "Kitchen Assistant",
    "Cashier",
  ])
    expect(professionalRole(title), title).toBe(false);
});
it("retains professional and commercial jobs at those same employers", () => {
  for (const title of [
    "Data Pipeline Engineer",
    "Plant Automation Engineer",
    "Site Reliability Engineer",
    "Control Systems Architect",
    "Software Engineer - Pipelines",
    "IT Support Technician",
    "Marketing Manager",
    "Regional Driver Software Engineer",
    "Chef de projet marketing",
    "Warehouse Team Manager",
    "Facility Security Officer (FSO)",
    "Mobile Security Engineer",
    "Evergreen - AI Engineer",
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
    "Care Coordinator",
    "Senior Manager, Installation Partnerships",
    "Senior Software Engineer (Data Pipeline Team)",
    "Mechanical Engineer",
  ])
    expect(professionalRole(title), title).toBe(true);
});

it("applies the same frontline scope in the other languages EzJobs reads", () => {
  for (const title of ["Verkäufer (m/w/d)", "LKW-Fahrer / Berufskraftfahrer CE", "Dependiente/a 24hs", "Vendedor/a Electricidad", "Camarero/a de Pisos",
    "MAGAZZINIERE TUTTO FARE", "Commesso/a per supermercato", "Addetto/a vendite per commercio", "Addetto alla cucina", "Vendeur H/F", "Winkelmedewerker Utrecht",
    "Undersköterska dagtid", "CE-Chaufförer med ADR", "Chauffeur B", "Mekaniker till Wangeskog", "Resande montör"])
    expect(professionalRole(title), title).toBe(false);
  for (const title of ["Verkaufsleiter SaaS", "Addetto/a contabilità", "Monteur vidéo", "Vertriebsmitarbeiter Innendienst", "Account Manager Verkauf", "Säljare till Stockholm",
    "Responsable de ventas", "Chef de projet marketing", "Logistikchef", "Pflegefachkraft (w/m/d)", "Maskiningenjör"])
    expect(professionalRole(title), title).toBe(true);
});
