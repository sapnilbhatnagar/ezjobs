import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LaunchTable, type Launch } from "./AdminLaunches";

const launch = (patch: Partial<Launch>): Launch => ({
  id: "sample", name: "Sample site", url: "https://example.com/", status: "scheduled", launch_on: "2027-01-25",
  note: "Nothing to do", revision: 0, updated: "2026-12-22T17:00:00Z", ...patch,
});

it("lists each site with its status, date and note, and links the page once it is live", () => {
  const html = renderToStaticMarkup(<LaunchTable saved={() => {}} items={[
    launch({}), launch({ id: "listed", name: "Listed site", status: "live", launch_on: null, url: "https://www.example.org/ezjobs" }),
  ]} />);
  expect(html).toContain("All · 2");
  expect(html).toContain("Scheduled · 1");
  expect(html).not.toContain("Needs a badge · 0");
  expect(html).toContain('value="2027-01-25"');
  expect(html).toContain("Nothing to do");
  expect(html).toContain(">example.org/ezjobs</a>");
  expect(html).not.toContain(">example.com/</a>");
  expect(html.indexOf("Listed site")).toBeLessThan(html.indexOf("Sample site"));
  expect(html).not.toContain(">Save<");
});
