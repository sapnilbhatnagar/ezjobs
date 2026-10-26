import assert from "node:assert/strict";

// Product colours are checked in portals too. Company identity marks and map
// imagery, and the colour picker's theme previews, retain their own colours; the explicitly approved EzJobs Pink fill is allowed, while product text stays neutral.
export async function assertProductPalette(page) {
  const violations = await page.evaluate(() => {
    const rgb = (value) =>
      value
        .match(/^rgba?\(([^)]+)\)/)?.[1]
        .split(",")
        .map(Number);
    const visible = (value) => value && (value.length !== 4 || value[3] >= 0.1);
    // Generic blue is a saturated hue between cyan and indigo. EzPost periwinkle (hue ~243,
    // user request 19 October 2026) and the violets sit just above this band.
    const blue = (value) => {
      const c = rgb(value);
      if (!visible(c)) return false;
      const [r, g, b] = c.slice(0, 3).map((v) => v / 255);
      const max = Math.max(r, g, b),
        min = Math.min(r, g, b),
        d = max - min;
      if (max !== b || d < 0.12 || d / max < 0.25) return false;
      const hue = 60 * (4 + (r - g) / d);
      return hue >= 195 && hue <= 238;
    };
    // Ruby, Light Ruby and Rose are the user's explicitly chosen red themes (19 October 2026).
    const redTheme = ["ruby", "ruby-light", "rose"].includes(
      document.querySelector("[data-palette]")?.dataset.palette,
    );
    const pinkBrand = document.querySelector('[data-palette="pink"]') !== null;
    const requestedPink = (value) => {
      const c = rgb(value);
      return (
        pinkBrand &&
        visible(c) &&
        Math.abs(c[0] - 250) < 30 &&
        Math.abs(c[1] - 81) < 30 &&
        Math.abs(c[2] - 110) < 30
      );
    };
    const red = (value) => {
      if (redTheme) return false;
      const c = rgb(value);
      return visible(c) && c[0] - c[1] > 24 && c[0] - c[2] > 18 && c[0] > 85;
    };
    const shown = (n) =>
      n.getClientRects().length &&
      getComputedStyle(n).visibility !== "hidden" &&
      !n.closest(
        ".brand-mark,.google-letter,.workspace-colour-scene,.workspace-colour-name",
      );
    const describe = (n, key, value) => ({
      element: n.className?.baseVal ?? n.className,
      label: n.textContent.trim().slice(0, 50),
      property: key,
      value,
    });
    const controls = [
      ...document.querySelectorAll(
        'button,a,input,[role="option"],[role="slider"],.MuiSwitch-switchBase,.MuiMenuItem-root',
      ),
    ].filter(shown);
    const found = controls.flatMap((n) => {
      const s = getComputedStyle(n);
      return ["color", "backgroundColor", "borderTopColor", "outlineColor"]
        .filter(
          (key) =>
            blue(s[key]) ||
            (red(s[key]) && !(key !== "color" && requestedPink(s[key]))),
        )
        .map((key) => describe(n, key, s[key]));
    });
    for (const n of controls) {
      const background = getComputedStyle(n).backgroundImage;
      if (
        [...background.matchAll(/rgba?\([^)]+\)/g)].some(
          (m) => red(m[0]) && !requestedPink(m[0]),
        )
      )
        found.push(describe(n, "backgroundImage", background));
    }
    // Direct text nodes avoid counting a coloured decorative child as text.
    for (const n of document.querySelectorAll("body *")) {
      if (
        !shown(n) ||
        n.closest("svg,style,script") ||
        ![...n.childNodes].some(
          (child) =>
            child.nodeType === Node.TEXT_NODE && child.textContent.trim(),
        )
      )
        continue;
      const color = getComputedStyle(n).color;
      if (red(color)) found.push(describe(n, "textColor", color));
    }
    return found;
  });
  assert.deepEqual(
    violations,
    [],
    "Product has no red buttons/text or generic blue controls",
  );
}
