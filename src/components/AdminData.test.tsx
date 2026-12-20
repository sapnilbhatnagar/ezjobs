import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import AdminSources from "./AdminSources";

const { effects, rpc } = vi.hoisted(() => ({
  effects: [] as (() => (() => void) | undefined)[],
  rpc: vi.fn(async () => ({ rows: [] })),
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (setup: (typeof effects)[number]) => effects.push(setup),
}));
vi.mock("../lib/backend", () => ({ rpc }));

afterEach(() => {
  effects.length = 0;
  vi.clearAllMocks();
});

it("loads only filters and the first employer page immediately, deferring the sponsor register", () => {
  renderToStaticMarkup(<AdminSources />);
  const cleanup = effects.map((mount) => mount());
  try {
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenCalledWith("ezjobs_admin_source_filters", {});
    expect(rpc).toHaveBeenCalledWith("ezjobs_admin_companies", {
      p: expect.objectContaining({ page: 1, size: 20, status: "all" }),
    });
  } finally {
    cleanup.forEach((end) => end?.());
  }
});
