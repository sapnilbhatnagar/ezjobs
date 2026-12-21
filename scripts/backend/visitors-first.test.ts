import { expect, it, vi } from "vitest";
import { withBulkSlot } from "../../server/bulk.ts";

it("stops immediately if busy and never runs a catalogue query", async () => {
  const rpc = vi.fn().mockResolvedValue(false), work = vi.fn();
  expect(await withBulkSlot("expand", work, rpc)).toBeUndefined();
  expect(work).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledExactlyOnceWith("ezjobs_bulk_slot", expect.objectContaining({p_action:"expand"}), 1500);
});
it("releases a slow acquisition without starting or retrying", async () => {
  const start = vi.spyOn(Date, "now").mockReturnValueOnce(0).mockReturnValueOnce(1001);
  const rpc = vi.fn().mockResolvedValue(true), work = vi.fn();
  try {
    await withBulkSlot("expand", work, rpc);
    expect(work).not.toHaveBeenCalled();
    expect(rpc.mock.calls.map(([,args]) => args.p_action)).toEqual(["expand", "release"]);
  } finally { start.mockRestore(); }
});
it("always releases the owner's slot after a failure", async () => {
  const rpc = vi.fn().mockResolvedValue(true);
  await expect(withBulkSlot("collect", async () => { throw Error("stop"); }, rpc)).rejects.toThrow("stop");
  expect(rpc.mock.calls[1][1]).toEqual({ p_owner: rpc.mock.calls[0][1].p_owner, p_action: "release" });
});
