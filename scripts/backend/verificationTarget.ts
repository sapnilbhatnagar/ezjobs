// Public checks may use a preview. Production operator credentials may not.
const production = "https://www.ezjobs.company";
export const testBackend = "https://jwazxgxywjnlldufrowx.supabase.co";

export function verificationTarget(value: string, allowLocalFixture = false) {
  const url = new URL(value);
  if (value !== url.origin && value !== url.origin + "/")
    throw Error("Expected a bare verification origin.");
  if (url.origin !== production && !(allowLocalFixture && url.protocol === "http:" &&
      ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)))
    throw Error("Refusing to send credentials to this verification target.");
  return url.origin;
}

export function checkFixtures(fixture: { url: string; accounts: { email: string }[] }) {
  if (fixture.url !== testBackend || !fixture.accounts.length || !fixture.accounts.every(a =>
    /^ezjobs-test-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}@example\.invalid$/.test(a.email)))
    throw Error("Expected disposable EzJobs fixtures.");
}
