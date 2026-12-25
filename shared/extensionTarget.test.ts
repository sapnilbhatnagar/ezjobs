import { expect, it } from "vitest";
import { extensionTarget } from "./extensionTarget";
const role = "/team-2/01234567-89ab-cdef-0123-456789abcdef";

it("selects only the requested application and removes tracking parameters", () => {
  for (const host of ["jobs.lever.co", "jobs.eu.lever.co"]) {
    const posting = "https://" + host + role;
    expect(extensionTarget(posting + "/?lever-source=site")).toBe(posting + "/apply");
    expect(extensionTarget(posting + "/apply#team")).toBe(posting + "/apply");
  }
  const greenhouse = "https://job-boards.greenhouse.io/Team_1/jobs/123";
  expect(extensionTarget(greenhouse + "?gh_src=1")).toBe(greenhouse);
});

it("rejects other sites, non-HTTPS requests and ambiguous application paths", () => {
  for (const url of [
    "http://jobs.lever.co" + role,
    "https://jobs.lever.co.evil.example" + role,
    "https://jobs.lever.co@evil.example" + role,
    "https://jobs.lever.co" + role + "/apply/extra",
    "https://jobs.lever.co/" + role,
    "https://jobs.lever.co/team/123",
    "https://job-boards.greenhouse.io/../jobs/123",
    "https://job-boards.greenhouse.io/team%2Fother/jobs/123",
    "https://job-boards.greenhouse.io/team/jobs/123/other",
    "https://job-boards.greenhouse.io/team/jobs",
  ]) expect(extensionTarget(url)).toBeNull();
});
