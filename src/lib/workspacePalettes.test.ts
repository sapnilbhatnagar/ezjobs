import { afterEach, describe, expect, it, vi } from "vitest";
import {
  oklch,
  readClusterStyle,
  readWorkspacePalette,
  workspacePalettes,
} from "./workspacePalettes";
afterEach(() => vi.unstubAllGlobals());
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
describe("generated workspace palettes", () => {
  it("keeps every label, link and selected chip readable in every theme", () => {
    for (const p of workspacePalettes) {
      for (const stop of p.stops)
        expect(contrast(p.on, stop), `${p.id} label`).toBeGreaterThanOrEqual(
          4.5,
        );
      expect(contrast(p.ink, "#ffffff"), `${p.id} ink`).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrast(p.deep, p.soft), `${p.id} chip`).toBeGreaterThanOrEqual(
        7,
      );
      expect(
        contrast(p.deep, "#ffffff"),
        `${p.id} deep`,
      ).toBeGreaterThanOrEqual(7);
    }
  });
  it("keeps containers pale and edges neutral so chrome stays white", () => {
    // Neutral, after Apple's and Google's dividers (2 November 2026), not the old warm grey.
    for (const p of workspacePalettes) {
      expect(luminance(p.soft), p.id).toBeGreaterThan(0.85);
      expect(p.edge).toBe("#dcdce1");
    }
  });
  it("uses the exact brand fills and stays inside sRGB", () => {
    expect(workspacePalettes.find((p) => p.id === "teal")!.fill).toBe(
      "#00ccbc",
    );
    expect(workspacePalettes.find((p) => p.id === "brand")!.fill).toBe(
      "#6352cc",
    );
    expect(workspacePalettes.find((p) => p.id === "lagoon")!.fill).toBe(
      "#0f766e",
    );
    expect(workspacePalettes.find((p) => p.id === "cyan")!.fill).toBe(
      "#22d3ee",
    );
    expect(workspacePalettes.find((p) => p.id === "jade")!.fill).toBe(
      "#9be7c6",
    );
    const cyan = workspacePalettes.find((p) => p.id === "cyan")!;
    expect([cyan.on, cyan.ink, cyan.deep]).toEqual(["#232326", "#232326", "#232326"]);
    expect(oklch(0.6, 0.5, 250)).toMatch(/^#[0-9a-f]{6}$/);
    expect(oklch(1, 0, 0)).toBe("#ffffff");
  });
});
describe("workspace palette preference", () => {
  it("defaults to gold when a preference is missing, unknown or storage is blocked", () => {
    for (const stored of [null, "obsolete"]) {
      vi.stubGlobal("localStorage", { getItem: () => stored });
      expect(readWorkspacePalette()).toBe("gold");
    }
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readWorkspacePalette()).toBe("gold");
  });
  it("preserves a supported choice and migrates retired names", () => {
    for (const [stored, expected] of [
      ["ruby-light", "ruby-light"],
      ["brand", "brand"],
      ["violet", "violet"],
      ["coral", "ruby-light"],
      ["graphite", "onyx"],
      ["emerald", "jade"],
      ["magenta", "rose"],
    ]) {
      vi.stubGlobal("localStorage", { getItem: () => stored });
      expect(readWorkspacePalette()).toBe(expected);
    }
  });
  it("defaults map clusters to white glass", () => {
    for (const stored of [null, "unknown"]) {
      vi.stubGlobal("localStorage", { getItem: () => stored });
      expect(readClusterStyle()).toBe("glass");
    }
    vi.stubGlobal("localStorage", { getItem: () => "density" });
    expect(readClusterStyle()).toBe("density");
  });
});
