import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ProductControls from "./ProductControls";
import { readWorkspacePalette } from "../lib/workspacePalettes";

vi.mock("../lib/Workspace", () => ({ useWorkspace: () => ({ applications: [] }) }));
vi.mock("../lib/Auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("../lib/Access", () => ({ useAccess: () => ({ active: false, loading: false }) }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({ enabled: true }) }));

const links = [
  ["map", "/map", "Job Maps"],
  ["list", "/?list=1", "Job List"],
  ["tracker", "/tracker", "Job Tracker"],
  ["auto-apply", "/auto-apply", "Auto Apply"],
  ["directory", "/jobs", "Directory"],
] as const;

it.each(links)("keeps primary navigation and the mute button consistent on %s", (current) => {
  const html = renderToStaticMarkup(
    <ProductControls current={current} palette={readWorkspacePalette()} onPalette={() => {}} />,
  );
  const nav = html.match(/<nav[^>]*aria-label="Product navigation"[^>]*>(.*?)<\/nav>/s)?.[1] ?? "";
  const anchors = [...nav.matchAll(/<a ([^>]+)>(.*?)<\/a>/gs)];
  expect(anchors).toHaveLength(links.length);
  for (const [i, [page, path, label]] of links.entries()) {
    const [, attrs, content] = anchors[i];
    expect(attrs).toContain(`href="${path}"`);
    expect(content.replace(/<[^>]+>/g, "").trim()).toBe(label);
    expect(attrs.includes('aria-current="page"')).toBe(current === page);
  }
  expect(html).toContain('aria-label="Mute interface sounds"');
});
