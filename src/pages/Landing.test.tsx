import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { PRICING } from "../lib/accessRules";
import { aboutSchema, aboutTours } from "../lib/about";
import Landing from "./Landing";

vi.mock("../components/ProductControls", () => ({
  default: ({ current }: { current: string }) => <nav>{current}</nav>,
}));
vi.mock("../lib/useWorkspaceAppearance", () => ({
  useWorkspaceAppearance: () => ({ theme: {}, style: {} }),
}));

it("shows a poster and keeps all three walkthroughs off the network until play", () => {
  const html = renderToStaticMarkup(<Landing />);
  expect(html).toContain('src="/media/about/map.webp"');
  expect(html).toContain("<nav>about</nav>");
  expect(html).toContain('preload="none"');
  expect(html).not.toMatch(/<(video|source|link)[^>]*(src=|autoplay|\.mp4)/i);
  expect(html.match(/aria-pressed=/g)).toHaveLength(3);
  expect(html.match(/<video/g)).toHaveLength(1);
  for (const tour of aboutTours) expect(html).toContain(tour.label);
  expect(aboutSchema.video.map((v) => v.duration)).toEqual([
    "PT12S",
    "PT12S",
    "PT12S",
  ]);
});

it("makes the date, location and access rules readable without the films", () => {
  const html = renderToStaticMarkup(<Landing />);
  for (const text of [
    "Spotted",
    "21 days",
    "45 days",
    "A city pin is approximate",
    "preview every role",
    "Selected roles",
    "£" + PRICING[0].price,
    "until you cancel",
  ])
    expect(html).toContain(text);
  expect(html).toContain('href="/jobs"');
  expect(html).toContain('href="/pricing"');
});
