import { afterEach, describe, it, expect, vi } from "vitest";
import { hydrateRoleDetail } from "./roleDetail";
afterEach(() => vi.unstubAllGlobals());
describe("bounded employer detail enrichment", () => {
  it("never fetches arbitrary outbound employer links or already stored descriptions", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const role of [
      { source_url: "https://localhost/secret" },
      { source_url: "https://jobs.smartrecruiters.com.evil.test/a/b" },
      {
        source_url: "https://jobs.smartrecruiters.com/Acme/123",
        description: "Stored description",
      },
    ])
      expect(await hydrateRoleDetail(role)).toBe(role);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("renders only public sections as text and retains the real apply link", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            jobAd: {
              sections: {
                jobDescription: {
                  title: "The role",
                  text: "<p>Build things</p><script>alert(1)</script>",
                },
                qualifications: { text: "<p>Relevant experience</p>" },
              },
            },
          }),
        ),
      );
    vi.stubGlobal("fetch", fetch);
    const role = { source_url: "https://jobs.smartrecruiters.com/Acme/123" };
    const result = await hydrateRoleDetail(role);
    expect(result?.description).toContain("Build things");
    expect(result?.description).toContain("Relevant experience");
    expect(result?.description).not.toContain("<script>");
    expect(result?.source_url).toBe(role.source_url);
    expect(fetch.mock.calls[0][0]).toBe(
      "https://api.smartrecruiters.com/v1/companies/Acme/postings/123",
    );
  });
  it("keeps the employer posting usable when its detail endpoint is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("timeout")));
    const role = { source_url: "https://jobs.smartrecruiters.com/Acme/123" };
    expect(await hydrateRoleDetail(role)).toBe(role);
  });
});

const listing = {
  source_url: "https://jobs.smartrecruiters.com/acme/123",
  source_board: "acme", source_job_id: "123", id: "job-1",
  title: "Analyst", published_at: "2026-12-19T11:00:00Z",
};
const posted = {
  name: "Analyst", releasedDate: listing.published_at,
  company: { identifier: "Acme" }, id: "123",
  jobAd: { sections: { jobDescription: { text: "<p>Build reporting tools.</p>".repeat(14) } } },
};
it("persists only an exact SmartRecruiters identity, title and release date match", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const options = { onRateLimit: vi.fn() };
  for (const patch of [
    { id: "321" }, { name: "Editor" }, { company: { identifier: "Another" } },
    { releasedDate: "2026-12-11T11:00:00Z" }, { jobAd: { sections: {} } },
  ]) {
    fetch.mockResolvedValueOnce(Response.json({ ...posted, ...patch }));
    expect(await hydrateRoleDetail(listing, options)).toBe(listing);
  }
  fetch.mockResolvedValueOnce(Response.json(posted));
  expect((await hydrateRoleDetail(listing, options))?.description).toContain("Build reporting tools");
});
