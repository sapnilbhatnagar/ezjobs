import { afterEach, describe, expect, it, vi } from "vitest";
import { readWorkspacePalette } from "./workspacePalettes";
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
    vi.stubGlobal("localStorage", { getItem: () => "forest" });
    expect(readWorkspacePalette()).toBe("forest");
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
