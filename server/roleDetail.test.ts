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
