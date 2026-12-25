import { describe, it, expect } from "vitest";
import { MutationQueue } from "./MutationQueue";
const turn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
describe("private mutation queue", () => {
  it.each([true, false])("drains writes added during a refresh (success %s)", async success => {
    let finish!: () => void;
    const loading = new Promise<void>(resolve => { finish = resolve; });
    const calls: string[] = [];
    const queue = new MutationQueue(() => {}, async () => {
      calls.push("refresh");
      await loading;
      if (!success) throw Error("offline");
    });
    const add = (id: string) => queue.add(async () => { calls.push(id); }, async () => {});
    add("first");
    await turn();
    add("second");
    expect(calls).toEqual(["first", "refresh"]);
    finish();
    await turn();
    expect(calls).toEqual(["first", "refresh", "second", "refresh"]);
    expect(queue.size).toBe(0);
  });

  it("serialises writes and refreshes once after the queue drains", async () => {
    const calls: string[] = [];
    let release!: () => void;
    const first = new Promise<void>((r) => (release = r));
    const queue = new MutationQueue(
      () => {},
      async () => {
        calls.push("refresh");
      },
    );
    queue.add(
      async () => {
        calls.push("first");
        await first;
      },
      async () => {},
    );
    queue.add(
      async () => {
        calls.push("second");
      },
      async () => {},
    );
    expect(calls).toEqual(["first"]);
    release();
    await turn();
    expect(calls).toEqual(["first", "second", "refresh"]);
    expect(queue.size).toBe(0);
  });
  it("retains a failed task for an idempotent retry", async () => {
    let attempts = 0;
    const states: number[] = [];
    const queue = new MutationQueue(
      (n) => states.push(n),
      async () => {},
    );
    queue.add(
      async () => {
        if (++attempts === 1) throw Error("offline");
      },
      async () => {},
    );
    await turn();
    expect(queue.size).toBe(1);
    queue.retry();
    await turn();
    expect(attempts).toBe(2);
    expect(queue.size).toBe(0);
    expect(states).toContain(1);
  });
  it("discards stale dependent edits and reloads on a version conflict", async () => {
    let reloads = 0,
      second = false;
    const queue = new MutationQueue(
      () => {},
      async () => {},
    );
    queue.add(
      async () => {
        throw Object.assign(Error("conflict"), { code: "PT409" });
      },
      async () => {
        reloads++;
      },
    );
    queue.add(
      async () => {
        second = true;
      },
      async () => {},
    );
    await turn();
    expect(reloads).toBe(1);
    expect(second).toBe(false);
    expect(queue.size).toBe(0);
  });
  it("does not refresh or apply remaining tasks after account cleanup", async () => {
    let release!: () => void,
      refresh = false,
      second = false;
    const wait = new Promise<void>((r) => (release = r));
    const queue = new MutationQueue(
      () => {},
      async () => {
        refresh = true;
      },
    );
    queue.add(
      () => wait,
      async () => {},
    );
    queue.add(
      async () => {
        second = true;
      },
      async () => {},
    );
    queue.close();
    release();
    await turn();
    expect(second).toBe(false);
    expect(refresh).toBe(false);
  });
});
