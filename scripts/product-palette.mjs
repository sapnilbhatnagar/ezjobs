import assert from "node:assert/strict";

// The no-blue rule applies to every product route, including MUI portals.
// Company marks and map tiles retain their source identity colours.
export async function assertProductPalette(page) {
  const blue = await page.evaluate(() => {
    const isBlue = (value) => {
      const rgb = value
        .match(/^rgba?\(([^)]+)\)/)?.[1]
        .split(",")
        .map(Number);
      if (!rgb || (rgb.length === 4 && rgb[3] < 0.1)) return false;
      const [r, g, b] = rgb;
      return b - r > 28 && b - g > 18 && b > 80;
    };
    return [
      ...document.querySelectorAll(
        'button, a, input, [role="option"], [role="slider"], .MuiSwitch-switchBase, .MuiMenuItem-root',
      ),
    ]
      .filter((n) => n.getClientRects().length && !n.closest(".brand-mark"))
      .flatMap((n) => {
        const style = getComputedStyle(n);
        return ["color", "backgroundColor", "borderTopColor", "outlineColor"]
          .filter((key) => isBlue(style[key]))
          .map((key) => ({
            element: n.className?.baseVal ?? n.className,
            label: n.textContent.trim().slice(0, 50),
            property: key,
            value: style[key],
          }));
      });
  });
  assert.deepEqual(blue, [], "Product controls use coral, never generic blue");
}
