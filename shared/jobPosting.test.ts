import { expect, it } from "vitest";
import { jobPosting, type Posting } from "./jobPosting.ts";

const advert: Posting = { title: "Data Analyst", employer: "Acme", url: "https://www.ezjobs.company/job/a", description: "<p>Work.</p>", length: 900, posted: "2026-12-20T09:00:00.000Z", places: [["Leeds", "", "GB"]] };
it("states one office, or each of several, with nothing made up", () => {
  const one = jobPosting(advert)!;
  expect(one).toMatchObject({ "@type": "JobPosting", datePosted: advert.posted, directApply: false, jobLocation: { address: { addressLocality: "Leeds", addressCountry: "GB" } } });
  for (const missing of ["baseSalary", "identifier", "employmentType", "jobLocationType", "validThrough"]) expect(one).not.toHaveProperty(missing);
  expect(jobPosting({ ...advert, places: [["Austin", "TX", "US"], ["", "", "IE"]] })!.jobLocation).toEqual([
    { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Austin", addressRegion: "TX", addressCountry: "US" } },
    { "@type": "Place", address: { "@type": "PostalAddress", addressCountry: "IE" } }]);
});
it("marks remote work only with the countries it is open to", () => {
  const remote = jobPosting({ ...advert, places: [], remote: ["Germany"] })!;
  expect(remote).toMatchObject({ jobLocationType: "TELECOMMUTE", applicantLocationRequirements: [{ "@type": "Country", name: "Germany" }] });
  expect(remote).not.toHaveProperty("jobLocation");
  expect(jobPosting({ ...advert, places: [] })).toBeNull();
});
it("keeps the employer's own pay and reference, and leaves out a short advert", () => {
  expect(jobPosting({ ...advert, pay: { min: 31236, max: 40000, currency: "GBP" }, reference: "R-17", intern: true })).toMatchObject({
    baseSalary: { currency: "GBP", value: { minValue: 31236, maxValue: 40000, unitText: "YEAR" } }, identifier: { name: "Acme", value: "R-17" }, employmentType: "INTERN" });
  expect(jobPosting({ ...advert, pay: { min: 50000, max: 50000, currency: "EUR" } })!.baseSalary!.value).toEqual({ "@type": "QuantitativeValue", value: 50000, unitText: "YEAR" });
  expect(jobPosting({ ...advert, length: 120 })).toBeNull();
});
