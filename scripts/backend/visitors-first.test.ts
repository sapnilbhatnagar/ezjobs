import { expect, it, vi } from "vitest";
import { visitorsFirst } from "./visitors-first.ts";

it("waits while the site is slow, carries on once it recovers, and gives up if it does not", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  const time = vi.fn().mockResolvedValueOnce(9000).mockResolvedValueOnce(Infinity).mockResolvedValue(600);
  expect(await visitorsFirst({ time, pause: 1 })).toBe(true);
  expect(time).toHaveBeenCalledTimes(3);
  const stuck = vi.fn().mockResolvedValue(Infinity);
  expect(await visitorsFirst({ time: stuck, tries: 3, pause: 1 })).toBe(false);
  expect(stuck).toHaveBeenCalledTimes(3);
});
