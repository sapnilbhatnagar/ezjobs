import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import BrandMark, { logoSource } from "./BrandMark";
import { publicEdge } from "../lib/publicRead";

it("requests only the public tenant or domain without job paths or tracking parameters", () => {
  expect(logoSource("https://jobs.ashbyhq.com/test-board/123?ref=track")).toBe(
    "/api/logo?board=" + encodeURIComponent("https://jobs.ashbyhq.com/test-board"),
  );
  expect(logoSource("https://www.example.org/jobs?ref=track")).toBe("/api/logo?domain=example.org");
  expect(logoSource("https://a3.bamboohr.com/careers")).toBe("/api/logo?board=" + encodeURIComponent("https://a3.bamboohr.com/careers"));
  expect(logoSource("https://acme.teamtailor.com/jobs/1")).toBeNull();
  const html = renderToStaticMarkup(
    <BrandMark company={{ name: "Example", website: "https://example.org/jobs", color: "#fff", mark: "E" }} />,
  );
  expect(html).toContain(publicEdge + "/api/logo?domain=example.org");
  expect(html.toLowerCase()).toContain('crossorigin="anonymous"');
  expect(html.toLowerCase()).toContain('referrerpolicy="no-referrer"');
});
