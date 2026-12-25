import { expect, it } from "vitest";
import { verificationTarget, checkFixtures, testBackend } from "./verificationTarget.ts";

it("limits operator access to production and local tests to disposable accounts", () => {
  const site = "https://www.ezjobs.company";
  expect(verificationTarget(site + "/")).toBe(site);
  for (const other of ["http://localhost:4176", "http://127.0.0.1:5174"]) {
    expect(() => verificationTarget(other)).toThrow();
    expect(verificationTarget(other, true)).toBe(other);
  }
  for (const invalid of [site + ".example", site + "/path", site + "?x=1", "https://user@www.ezjobs.company", "http://localhost.example"])
    expect(() => verificationTarget(invalid, true)).toThrow();
  const accounts = [{ email: "ezjobs-test-00000000-0000-4000-8000-000000000000@example.invalid" }];
  checkFixtures({ url: testBackend, accounts });
  expect(() => checkFixtures({ url: testBackend + ".example", accounts })).toThrow();
  expect(() => checkFixtures({ url: testBackend, accounts: [...accounts, { email: "member@example.invalid" }] })).toThrow();
});
