import type { Declaration, Helpers, Plugin, Root, Rule } from "postcss";
import { nameColours } from "../src/lib/nightColours.ts";

// Names every fixed colour in the stylesheets and gives each name a night value. Admin has its own
// two themes, and world map markers follow the map's own light or dark ground.
export const nightTheme: Plugin = {
  postcssPlugin: "ezjobs-night",
  OnceExit(sheet: Root, { Rule: NewRule, Declaration: NewDeclaration }: Helpers) {
    if (/node_modules|\/admin[^/]*\.css/.test(sheet.source?.input.file ?? "")) return;
    const names = new Map<string, [string, string]>();
    sheet.walkDecls((decl) => {
      if (decl.parent?.type !== "rule") return;
      const rule = decl.parent as Rule;
      if (rule.selector.includes("data-theme") || rule.selectors.every((selector) => selector.includes(".atlas-pins"))) return;
      const fill = rule.nodes.find((node): node is Declaration => node.type === "decl" && /^background(?:-color)?$/.test(node.prop));
      decl.value = nameColours(decl.prop, decl.value, names, fill?.value) ?? decl.value;
    });
    if (!names.size) return;
    const list = (index: 0 | 1) => [...names].map(([prop, values]) => new NewDeclaration({ prop, value: values[index] }));
    sheet.append(new NewRule({ selector: ":root", nodes: list(0) }), new NewRule({ selector: ":root[data-theme=night]", nodes: list(1) }));
  },
};
