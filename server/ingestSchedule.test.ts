import { expect, it, vi } from "vitest";
import { runTask } from "../api/ingest.ts";
import { collectSources } from "./sourceWorker.ts";
import { sendJobAlerts } from "./jobAlerts.ts";

vi.mock("./sourceWorker.ts", () => ({ collectSources: vi.fn() }));
vi.mock("./jobAlerts.ts", () => ({ sendJobAlerts: vi.fn() }));

it("keeps scheduled and reserve reads bounded and job emails separate", async () => {
  await runTask(null);
  await runTask("reserve");
  await runTask("alerts");
  expect(vi.mocked(collectSources).mock.calls).toEqual([
    [{ limit: 12, concurrency: 1 }],
    [{ limit: 12, concurrency: 1 }],
  ]);
  expect(sendJobAlerts).toHaveBeenCalledTimes(1);
});
