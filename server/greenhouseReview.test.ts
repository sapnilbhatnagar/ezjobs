import { expect, it } from "vitest";
import { review } from "../scripts/backend/greenhouse-review.ts";

const now = Date.parse("2026-12-21T00:00:00Z");
function listing(id: number) {
  return { id, internal_job_id: 11, title: "Data Pipeline Engineer",
    location: { name: "London, United Kingdom" },
    absolute_url: "https://boards.greenhouse.io/acme/jobs/" + id,
    first_published: "2026-12-16T00:00:00Z", updated_at: "2026-12-18T00:00:00Z" };
}
function feed(jobs: ReturnType<typeof listing>[], total = jobs.length) {
  return async (_slug: string, id?: number) => id === undefined
    ? { jobs, meta: { total } }
    : { ...jobs.find(j => j.id === id), content: "Role details ".repeat(25) };
}
it("groups locations by requisition, refreshes changes and reports vanished IDs", async () => {
  const jobs = [listing(1), listing(2), { ...listing(3), location: { name: "Paris, France" } }];
  const a = await review("acme", "GB", undefined, feed(jobs), now);
  expect(a).toMatchObject({ links: 2, requisitions: 1, details: 2 });
  const b = await review("acme", "GB", a.snapshot, feed(jobs), now);
  expect(b.details).toBe(0);
  const changed = { ...listing(1), updated_at: "2026-12-20T00:00:00Z" };
  const c = await review("acme", "GB", b.snapshot, feed([changed]), now);
  expect(c).toMatchObject({ details: 1, removed: ["2"] });
  expect(c.snapshot.entries[1].role?.posted).toBe(Date.parse(changed.first_published));
  expect((await review("acme", "GB", c.snapshot, feed([changed]), now + 21 * 86400000)).links).toBe(0);
});
it("rejects incomplete reads, mixed snapshots and failed details", async () => {
  for (const read of [feed([], 0), feed([listing(1)], 2), feed([listing(1), listing(1)]),
    async (_: string, id?: number) => id ? null : feed([listing(1)])("acme"),
    async (_: string, id?: number) => id ? feed([listing(2)])("acme", 2) : feed([listing(1)])("acme")])
    await expect(review("acme", "GB", undefined, read, now)).rejects.toThrow();
});
it("continues a bounded batch without redownloading unchanged descriptions", async () => {
  const read = feed(Array.from({ length: 28 }, (_, i) => listing(i + 1)));
  const a = await review("acme", "GB", undefined, read, now);
  expect(a).toMatchObject({ details: 25, pending: 3 });
  const b = await review("acme", "GB", a.snapshot, read, now);
  expect(b).toMatchObject({ details: 3, pending: 0, links: 28, removed: [] });
  await expect(review("other", "GB", b.snapshot, read, now)).rejects.toThrow();
});

import { regionalFeed } from "./greenhouseRegions.ts";
const pilot = "andurilindustries";
function regionalListing(id: number) {
  const job = listing(id);
  return { ...job, absolute_url: job.absolute_url.replace("/acme/", "/" + pilot + "/") };
}
const labels = { "London, United Kingdom": "GB" };
function regional(read: Parameters<typeof regionalFeed>[6], match = (_: string) => false) {
  return regionalFeed(pilot, labels, now - 21 * 86400000, now, AbortSignal.timeout(2000), match, read);
}
it("keeps only one approved ad per requisition and avoids unchanged detail reads", async () => {
  const list = [regionalListing(2), regionalListing(1),
    { ...regionalListing(3), location: { name: "Sydney, Australia" }, internal_job_id: 12 }];
  const a = await regional(feed(list));
  expect(a).toHaveLength(1);
  expect(a[0].externalId).toBe("greenhouse:1");
  expect(a.boardTotal).toBe(3);
  const b = await regional(async (slug, id) => {
    expect(id).toBeUndefined();
    return feed(list.reverse())(slug);
  }, hash => hash === a.fingerprint);
  expect(b.notModified).toBe(true);
  const changed = await regional(feed([{ ...list[0], location: { name: "Paris, France" } }]));
  expect(changed).toHaveLength(0);
  expect(changed.fingerprint).not.toBe(a.fingerprint);
});
it("refuses to reconcile a changing board, an incomplete detail, or an oversized batch", async () => {
  const jobs = [regionalListing(1)];
  let reads = 0;
  await expect(regional(async (slug, id) => {
    if (!id && ++reads > 1) return feed([regionalListing(2)])(slug);
    return feed(jobs)(slug, id);
  })).rejects.toThrow("snapshot changed");
  await expect(regional(async (slug, id) => id ? null : feed(jobs)(slug))).rejects.toThrow("detail changed");
  await expect(regional(feed(Array.from({ length: 13 }, (_, i) =>
    ({ ...regionalListing(i + 1), internal_job_id: i + 1 }))))).rejects.toThrow("budget");
});
