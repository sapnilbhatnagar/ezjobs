import { describe, expect, it } from "vitest";
import { nameColours, nightColour } from "./nightColours";

const luminance = (hex: string) => {
  const [r, g, b] = hex.slice(1).match(/../g)!.map((d) => parseInt(d, 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("night colours", () => {
  it("keeps every text colour readable on every light surface", () => {
    for (const text of ["#1d1d1f", "#292a24", "#6e6e73", "#655f54", "#62458b", "#75562e", "#0e7490", "#717171"])
      for (const surface of ["#ffffff", "#efe7da", "#f5f5f7", "#ededf0", "#f1ebf8"])
        expect(contrast(nightColour(text, "text"), nightColour(surface, "surface")), text + " on " + surface).toBeGreaterThan(4.5);
  });
  it("leaves white labels and transparent colours alone", () => {
    expect(nightColour("#fff", "text")).toBe("#fff");
    expect(nightColour("#ffffff00", "surface")).toBe("#ffffff00");
  });
  const named = (property: string, value: string, fill?: string) => {
    const names = new Map<string, [string, string]>();
    return { value: nameColours(property, value, names, fill), names: [...names.values()] };
  };
  it("darkens a white label only on a fill that turns light", () => {
    expect(named("color", "white", "var(--folio-gold)").names).toEqual([["white", "#211e18"]]);
    expect(named("color", "#fff", "var(--folio-paper)").value).toBeNull();
    expect(named("color", "#fff", "#62458b").value).toBeNull();
  });
  it("names each colour once with its day and night value", () => {
    expect(named("background", "#fff")).toEqual({ value: "var(--ufff)", names: [["#fff", expect.stringMatching(/^#[\da-f]{6}$/)]] });
    expect(named("box-shadow", "0 0 0 1px rgba(0, 0, 0, 0.06), 0 6px 20px rgba(0, 0, 0, 0.08)").names).toHaveLength(1);
    expect(named("background", "url(a.svg#fff)").value).toBeNull();
    expect(named("width", "10px").value).toBeNull();
  });
});
