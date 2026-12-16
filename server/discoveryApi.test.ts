import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/discovery";
import { serviceRpc } from "./serviceRpc";

vi.mock("./serviceRpc.ts", () => ({ serviceRpc: vi.fn() }));
afterEach(() => vi.clearAllMocks());

it("serves a deep link with one bounded read and no directory scan", async () => {
  const now = new Date().toISOString();
  const job = {
    id: "role-1",
    company_id: "firm",
    name: "Employer",
    title: "Developer",
    team: "Engineering",
    workplace: "Hybrid",
    published_at: now,
    cities: ["london"],
    posted_precision: "exact",
    location_scope: "city",
    substantive: true,
  };
  vi.mocked(serviceRpc)
    .mockResolvedValueOnce({
      role: {
        ...job,
        company: { id: job.company_id, name: job.name },
        status: "open",
        fetched_at: now,
        description: "Build useful products. ".repeat(40),
        source_url: "https://example.org/apply",
      },
      cities: [
        {
          id: "london",
          label: "London",
          country: "United Kingdom",
          country_code: "GB",
        },
      ],
      rows: [job],
    })
    .mockResolvedValueOnce(null);
  const req = {
    method: "GET",
    url: "/api/discovery?page=/job/role-1",
  } as IncomingMessage;
  const res = { setHeader: vi.fn(), end: vi.fn() } as unknown as ServerResponse;
  await handler(req, res);
  expect(serviceRpc).toHaveBeenCalledTimes(1);
  expect(serviceRpc).toHaveBeenCalledWith(
    "ezjobs_job_page",
    { p_id: "role-1" },
    6000,
  );
  expect(res.end).toHaveBeenCalledWith(
    expect.stringContaining("Developer at Employer"),
  );
  await handler(req, res);
  expect(res.statusCode).toBe(404);
  expect(res.setHeader).toHaveBeenCalledWith("X-Robots-Tag", "noindex");
});
