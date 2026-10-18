import assert from "node:assert/strict";

// Product colours are checked in portals too. Company identity marks and map
// imagery retain their own colours; neither permits red product text/actions.
export async function assertProductPalette(page) {
  const violations = await page.evaluate(() => {
    const rgb = (value) =>
      value
        .match(/^rgba?\(([^)]+)\)/)?.[1]
        .split(",")
        .map(Number);
    const visible = (value) => value && (value.length !== 4 || value[3] >= 0.1);
    const blue = (value) => {
      const c = rgb(value);
      return (
        visible(c) &&
        c[2] - c[0] > 28 &&
        c[2] - c[1] > 18 &&
        c[2] > 80 &&
        c[0] - c[1] < 12
      );
    };
    const red = (value) => {
      const c = rgb(value);
      return visible(c) && c[0] - c[1] > 24 && c[0] - c[2] > 18 && c[0] > 85;
    };
    const shown = (n) =>
      n.getClientRects().length &&
      getComputedStyle(n).visibility !== "hidden" &&
      !n.closest(".brand-mark,.google-letter");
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
        .filter((key) => blue(s[key]) || red(s[key]))
        .map((key) => describe(n, key, s[key]));
    });
    for (const n of controls) {
      const background = getComputedStyle(n).backgroundImage;
      if ([...background.matchAll(/rgba?\([^)]+\)/g)].some((m) => red(m[0])))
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
