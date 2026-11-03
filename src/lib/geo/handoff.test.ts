import { beforeEach, describe, expect, it } from "vitest";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
});

describe("the map hand-off", () => {
  it("passes a fresh camera once, and the same one to an immediate remount", async () => {
    const { writeHandoff, takeHandoff } = await import("./handoff");
    writeHandoff({ center: [-0.12, 51.51], zoom: 12.8 });
    const now = Date.now();
    expect(takeHandoff(now)).toEqual({ center: [-0.12, 51.51], zoom: 12.8, pitch: 0, bearing: 0 });
    expect(store.size).toBe(0);
    expect(takeHandoff(now + 500)?.zoom).toBe(12.8);
    expect(takeHandoff(now + 5000)).toBeNull();
  });
  it("ignores a stale or broken camera", async () => {
    const { takeHandoff } = await import("./handoff");
    const later = Date.now() + 60_000;
    store.set("ezjobs.map-handoff", JSON.stringify({ center: [0, 0], zoom: 3, at: Date.now() - 60_000 }));
    expect(takeHandoff(later)).toBeNull();
    store.set("ezjobs.map-handoff", "{nope");
    expect(takeHandoff(later + 10_000)).toBeNull();
  });
});
