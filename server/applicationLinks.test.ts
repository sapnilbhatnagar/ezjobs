import { expect, it, vi } from "vitest";
import { checkApplication } from "../scripts/backend/applicationLinks.ts";

const board = "workable:acme";
const role = {
  title: "R&D Engineer",
  id: "workable:123",
  url: "https://apply.workable.com/j/123",
};
const html = (body: string) =>
  new Response(body, {
    headers: { "Content-Type": "text/html; charset=UTF-8" },
  });
const page = "<title>R&amp;D Engineer - Acme</title>";
const direct = { ...role, url: "https://apply.workable.com/acme/j/123/" };

it("only accepts a Workable short link after the correct employer and ID resolve", async () => {
  const read = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.redirect(direct.url))
    .mockResolvedValueOnce(html(page));
  expect(await checkApplication(board, role, read)).toBe("matched");
  expect(read).toHaveBeenCalledTimes(2);
  expect(read.mock.calls[0][1]?.redirect).toBe("manual");
  expect(await checkApplication(board, role, async () => html(page))).toBe(
    "unconfirmed",
  );
});

it("stops before visiting custom hosts, mismatched IDs, tenants or insecure redirects", async () => {
  for (const url of [
    "https://example.org/acme/j/123",
    "https://apply.workable.com/other/j/123",
    "https://apply.workable.com/acme/j/1234",
    "http://apply.workable.com/acme/j/123",
    "https://u@apply.workable.com/acme/j/123",
  ]) {
    const read = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.redirect(url));
    expect(await checkApplication(board, role, read)).toBe(
      "manual_destination",
    );
    expect(read).toHaveBeenCalledTimes(1);
  }
});

it("holds expired, throttled, oversized and ambiguous pages for review", async () => {
  for (const [response, result] of [
    [html(page + "No longer accepting applications"), "possibly_closed"],
    [html("<title>R&amp;D Engineer II - Acme</title>"), "manual_title"],
    [html(page + "a".repeat(2000001)), "manual_size"],
    [new Response("", { status: 429 }), "rate_limited"],
    [new Response("", { status: 404 }), "unconfirmed"],
  ] as const) {
    expect(await checkApplication(board, direct, async () => response)).toBe(
      result,
    );
  }
});

it("binds each supported provider to its own job path", async () => {
  for (const [id, path] of [
    ["lever:eu/acme", "jobs.eu.lever.co/acme/123"],
    ["lever:acme", "jobs.lever.co/acme/123"],
    ["greenhouse:acme", "job-boards.eu.greenhouse.io/acme/jobs/123"],
    ["ashby:acme", "jobs.ashbyhq.com/acme/123"],
    ["teamtailor:acme", "acme.teamtailor.com/jobs/123-r-and-d-engineer"],
  ]) {
    const posting = {
      ...role,
      id: id.split(":")[0] + ":123",
      url: "https://" + path,
    };
    expect(await checkApplication(id, posting, async () => html(page))).toBe(
      "matched",
    );
    expect(
      await checkApplication(
        id,
        { ...posting, id: id.split(":")[0] + ":12" },
        async () => html(page),
      ),
    ).toBe("manual_destination");
  }
});
