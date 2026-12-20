import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import Tooltip, { tooltipPosition } from "./Tooltip";

const view = { innerWidth: 1280, innerHeight: 720 };
const size = { width: 144, height: 24 };
const control = { width: 36, height: 36, left: 1210, top: 300 };

it("places map hints to the left and keeps the toolbar centre clear", () => {
  expect(tooltipPosition(control, size, "left", view)).toEqual({ left: 1058, top: 306 });
});

it("flips and clamps hints near the edges of the window", () => {
  expect(tooltipPosition({ ...control, top: 680 }, size, "bottom", view)).toEqual({ left: 1128, top: 648 });
  expect(tooltipPosition({ ...control, left: 10 }, size, "left", view)).toEqual({ left: 8, top: 344 });
});

it("keeps the control's original name and pressed state without an extra toolbar wrapper", () => {
  const html = renderToStaticMarkup(
    <Tooltip title="Hide the hiring pulse">
      <button aria-label="Hiring pulse" aria-pressed={true} />
    </Tooltip>,
  );
  expect(html).toBe('<button aria-label="Hiring pulse" aria-pressed="true"></button>');
});
