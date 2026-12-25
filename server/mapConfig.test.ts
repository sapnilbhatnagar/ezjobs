import type { IncomingMessage, ServerResponse } from "node:http";
import { afterEach, expect, it, vi } from "vitest";
import mapConfig, { MAPBOX_MONTHLY_CAP } from "../api/map-config";
import { serviceRpc } from "./serviceRpc";

vi.mock("./serviceRpc", () => ({ serviceRpc: vi.fn() }));
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

const granted = { granted: true, loads: MAPBOX_MONTHLY_CAP, cap: MAPBOX_MONTHLY_CAP };
async function choose(claim: unknown) {
  vi.stubEnv("MAPBOX_TOKEN", "pk.synthetic_token_for_testing");
  vi.mocked(serviceRpc).mockResolvedValue(claim);
  const res = { setHeader: vi.fn(), end: vi.fn() };
  await mapConfig({ method: "GET" } as IncomingMessage, res as unknown as ServerResponse);
  return JSON.parse(res.end.mock.calls[0][0]);
}
it("permits the last budgeted map load", async () => {
  expect(await choose(granted)).toMatchObject({ engine: "mapbox" });
  expect(serviceRpc).toHaveBeenCalledWith("ezjobs_claim_map_load", { p_cap: 45000 }, 4000);
});
it.each([{ granted: false }, { ...granted, granted: "false" }, { ...granted, loads: 45001 },
  { ...granted, cap: 50000 }, { granted: true }, null])("keeps the fallback for invalid or denied claims %j", async claim => {
  const result = await choose(claim);
  expect(result.engine).toBe("maplibre");
  expect(result.token).toBeUndefined();
});
