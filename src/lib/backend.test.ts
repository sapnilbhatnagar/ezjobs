import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ account: "" }));
vi.mock("@supabase/auth-js", () => ({
  AuthClient: class {
    async getSession() {
      const session = state.account ? { user: { id: state.account }, access_token: state.account } : null;
      return { data: { session } };
    }
  },
}));

beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "example");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({})));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each(["other-account", ""])("prevents a pending write, export or deletion after a session change (%s)", async account => {
  const { rpc } = await import("./backend");
  const { deleteOwnAccount, downloadAccountData } = await import("./accountData");
  state.account = account;
  await expect(rpc("ezjobs_set_saved", {}, "original")).rejects.toMatchObject({ code: "42501" });
  await expect(downloadAccountData({ id: "original", created_at: "" })).rejects.toMatchObject({ code: "42501" });
  await expect(deleteOwnAccount("placeholder", "original")).rejects.toMatchObject({ code: "42501" });
  expect(fetch).not.toHaveBeenCalled();
});

it("reuses a role only within the same account", async () => {
  const { keepInAccount } = await import("./jobIndex");
  for (const id of ["first", "first", "second"]) {
    state.account = id;
    await keepInAccount("example-x0123456789ab", id);
  }
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch).toHaveBeenLastCalledWith("/api/account", expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer second" }),
  }));
});
