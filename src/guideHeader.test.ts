import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideHeader } from "../scripts/seo/guideHeader";
import { AVATARS } from "./lib/avatars";
import { portraits } from "./guideHeader";

// The guide pages carry a plain copy of the product's top bar. These keep the two the same.
describe("the top bar of the guide pages", () => {
  const source = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
  const names = (html: string) => [...html.matchAll(/<a[^>]*>([^<]+)<\/a>/g)].map((match) => match[1]);

  it("holds the same places in the same order", () => {
    const tabs = guideHeader.split("guide-tabs")[1]!.split("</nav>")[0]!;
    const links = guideHeader.split("guide-links")[1]!.split("</nav>")[0]!;
    const nav = source("./components/WorkspaceNav.tsx"), controls = source("./components/ProductControls.tsx").split("const links = (")[1]!;
    const order = (text: string, list: (string | undefined)[]) => list.map((name) => text.search(new RegExp(`\\b${name}\\s*<|^\\s*${name}\\s*$`, "m")));
    expect(names(tabs)).toEqual(["Job List", "Job Maps", "Job Tracker", "Auto Apply", "Directory"]);
    expect(names(links).slice(0, 3)).toEqual(["Guides", "About", "Pricing"]);
    for (const [text, list] of [[nav, names(tabs)], [controls, names(links).slice(0, 3)]] as const) {
      const at = order(text, list);
      expect(at.every((place, i) => place >= 0 && (i === 0 || place > at[i - 1]!))).toBe(true);
    }
  });

  it("shows the same pictures", () => {
    expect(AVATARS.map((avatar) => [avatar.id, avatar.bg])).toEqual(
      portraits.map((id, i) => [id, `${(i % 3) * 50}% ${i > 2 ? 100 : 0}%`]));
  });
});
