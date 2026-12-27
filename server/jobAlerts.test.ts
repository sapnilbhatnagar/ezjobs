import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import account from "../api/account";
import { jobEmail, newRoles, sendJobAlerts } from "./jobAlerts";
import { serviceRpc } from "./serviceRpc";
vi.mock("./serviceRpc.ts", () => ({ serviceRpc: vi.fn() }));
const id = "10000000-0000-4000-8000-0000000000d1";
const alert = { id, email: "person@example.invalid", label: "Tech jobs in <London>", ask: "city=london&tech_only=true&access=full&ids=1", search: "?city=london" };
const role = { id: "acme-x0123456789ab", title: "Engineer & more", location_label: "London", workplace: "Remote", company: { name: "Acme" } };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("RESEND_API_KEY", "re_synthetic"); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("weekly job emails", () => {
  it("asks the index only for what a search may ask, never for paid text", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ total: 1, items: [role] })); vi.stubGlobal("fetch", fetch);
    await newRoles(alert.ask, Date.parse("2027-01-08T07:00:00Z"));
    const url = new URL(fetch.mock.calls[0][0]);
    expect(Object.fromEntries(url.searchParams)).toEqual({ all: "true", limit: "10", since: "2027-01-01T07:00:00.000Z", city: "london", tech_only: "true" });
  });
  it("escapes adverts and labels, links to the public page and can be stopped in one click", () => {
    const mail = jobEmail(alert, 12, [role]);
    expect(mail.subject).toBe("12 new jobs this week: Tech jobs in <London>");
    expect(mail.html).toContain("Engineer &#38; more"); expect(mail.html).not.toContain("<London>");
    expect(mail.text).toContain("https://www.ezjobs.company/role/acme-x0123456789ab"); expect(mail.text).toContain("Acme · London · Remote");
    expect(mail.headers).toEqual({ "List-Unsubscribe": `<https://www.ezjobs.company/api/account?stop=${id}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
  });
  it("reopens only public filters for the week and routes catalogue jobs to the correct page", () => {
    const search = "?job=other&posted=hour&city=london&q=SQL+-lead&industry=all&access=full&utm_source=old";
    const mail = jobEmail({ ...alert, search }, 1, [{ ...role, id: "lever-acme-1" }]);
    expect(mail.text).toContain("https://www.ezjobs.company/job/lever-acme-1?utm_source=job-email");
    expect(mail.text).toContain("https://www.ezjobs.company/?posted=7&utm_source=job-email&city=london&q=SQL+-lead&industry=all");
    expect(mail.html).not.toMatch(/other|hour|access=full|utm_source=old/);
  });
  it("sends one batch, skips a week without new jobs and marks both", async () => {
    const quiet = { ...alert, id: id.replace(/1$/, "2"), ask: "city=paris" };
    vi.mocked(serviceRpc).mockImplementation(async (name) => (name === "ezjobs_due_job_alerts" ? [alert, quiet] : 2));
    const fetch = vi.fn(async (url: string) => (url.includes("resend") ? Response.json({ data: [] }) : Response.json(url.includes("paris") ? { total: 0, items: [] } : { total: 1, items: [role] }))); vi.stubGlobal("fetch", fetch);
    expect(await sendJobAlerts()).toEqual({ due: 2, sent: 1, failed: 0 });
    expect(fetch.mock.calls.filter(([url]) => url.includes("resend"))).toHaveLength(1);
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_due_job_alerts", { p_limit: 40 });
    expect(serviceRpc).toHaveBeenLastCalledWith("ezjobs_sent_job_alerts", { p_ids: expect.arrayContaining([alert.id, quiet.id]) });
  });
  it("marks nothing when the emails were refused, so they go out the next day", async () => {
    vi.mocked(serviceRpc).mockResolvedValue([alert]);
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url.includes("resend") ? new Response("{}", { status: 429 }) : Response.json({ total: 1, items: [role] }))));
    await expect(sendJobAlerts()).rejects.toThrow("email_refused_429");
    expect(serviceRpc).toHaveBeenCalledTimes(1);
  });
});

describe("the stop link", () => {
  async function open(method: string, stop: string) {
    const headers: Record<string, string> = {}, res = { statusCode: 200, body: "", setHeader(name: string, value: string) { headers[name] = value; }, end(text: string) { this.body = text; } };
    await account({ method, url: "/api/account?stop=" + stop, headers: {} } as unknown as IncomingMessage, res as unknown as ServerResponse);
    return res;
  }
  it("only asks when a mail scanner opens it, and stops when someone presses the button", async () => {
    expect((await open("GET", id)).body).toContain("Stop this email"); expect(serviceRpc).not.toHaveBeenCalled();
    expect((await open("POST", id)).body).toContain("has stopped"); expect(serviceRpc).toHaveBeenCalledWith("ezjobs_stop_job_alert", { p_id: id }, 8000);
    expect((await open("POST", "1 or 1=1")).statusCode).toBe(400); expect(serviceRpc).toHaveBeenCalledTimes(1);
  });
});
