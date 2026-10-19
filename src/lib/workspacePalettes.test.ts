import { afterEach, describe, expect, it, vi } from "vitest";
import { readClusterStyle, readWorkspacePalette } from "./workspacePalettes";
afterEach(() => vi.unstubAllGlobals());
describe("workspace palette continuity", () => {
  it("migrates previous warm preferences without restoring red controls", () => {
    for (const [stored, expected] of [
      ["coral", "iris"],
      ["papaya", "iris"],
      ["mulberry", "iris"],
    ]) {
      vi.stubGlobal("localStorage", { getItem: () => stored });
      expect(readWorkspacePalette()).toBe(expected);
    }
  });
  it("preserves a supported non-red preference", () => {
    vi.stubGlobal("localStorage", { getItem: () => "jade" });
    expect(readWorkspacePalette()).toBe("jade");
  });
  it("moves retired palettes to their closest premium successor", () => {
    for (const [stored, expected] of [
      ["graphite", "onyx"],
      ["forest", "jade"],
      ["olive", "jade"],
      ["sand", "onyx"],
      ["orchid", "iris"],
      ["emerald", "jade"],
      ["aubergine", "iris"],
      ["champagne", "onyx"],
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
  it("defaults to the reference iris theme when a preference is missing, unknown or storage is blocked", () => {
    for (const stored of [null, "obsolete"]) {
      vi.stubGlobal("localStorage", { getItem: () => stored });
      expect(readWorkspacePalette()).toBe("iris");
    }
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(readWorkspacePalette()).toBe("iris");
  });
});
