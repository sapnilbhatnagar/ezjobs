import { describe, expect, it } from "vitest";
import { candidatesFromText, pageName, publicUrl, unreadableSystems } from "./boardDetect";

describe("finding a job board", () => {
  it("reads the provider and board from board links", () => {
    expect(candidatesFromText("https://job-boards.greenhouse.io/wise")).toEqual([{ provider: "greenhouse", slug: "wise" }]);
    expect(candidatesFromText("https://jobs.ashbyhq.com/wayve/123")).toEqual([{ provider: "ashby", slug: "wayve" }]);
    expect(candidatesFromText("https://jobs.lever.co/spotify")).toEqual([{ provider: "lever", slug: "spotify" }]);
    expect(candidatesFromText("https://careers.smartrecruiters.com/Wise1")).toEqual([{ provider: "smartrecruiters", slug: "Wise1" }]);
    expect(candidatesFromText("https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite")).toEqual([
      { provider: "workday", slug: "nvidia/NVIDIAExternalCareerSite/wd5" },
    ]);
    expect(candidatesFromText("https://acme.recruitee.com/o/engineer")).toEqual([{ provider: "recruitee", slug: "acme" }]);
  });
  it("finds embedded boards in a careers page and skips provider paths", () => {
    const html = `<script src="https://boards.greenhouse.io/embed/job_board/js?for=acme"></script><a href="https://jobs.lever.co/embed">x</a>`;
    expect(candidatesFromText(html)).toEqual([{ provider: "greenhouse", slug: "acme" }]);
  });
  it("names systems it cannot read yet", () => {
    expect(unreadableSystems("https://careers.ey.com successfactors.eu")).toEqual(["SAP SuccessFactors"]);
  });
  it("takes a readable employer name from the page", () => {
    expect(pageName("<title>Careers at Acme | Acme Ltd</title>")).toBe("Acme");
    expect(pageName('<meta property="og:site_name" content="Acme"><title>x</title>')).toBe("Acme");
  });
  it("refuses addresses and internal names", async () => {
    await expect(publicUrl("http://127.0.0.1/admin")).rejects.toThrow();
    await expect(publicUrl("https://intranet.local")).rejects.toThrow();
    await expect(publicUrl("https://[::1]/")).rejects.toThrow();
  });
});
