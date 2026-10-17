import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import ts from "typescript";
const root = resolve(import.meta.dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : /\.(tsx?|css)$/.test(entry.name) && !entry.name.includes(".test.")
        ? [join(dir, entry.name)]
        : [],
  );
const forbidden = new RegExp(
  `[${String.fromCodePoint(0x2014, 0x2705, 0x2713, 0x2714, 0x2611)}${String.fromCodePoint(0x2190)}-${String.fromCodePoint(0x21ff)}]`,
  "u",
);
describe("explicit product design rules", () => {
  it("keeps arrow glyphs, ticks and em dashes out of product-authored code and copy", () => {
    for (const path of files(root))
      expect(readFileSync(path, "utf8"), path).not.toMatch(forbidden);
  });
  it("does not import directional or tick icons into the product", () => {
    for (const path of files(root).filter((p) => p.endsWith(".tsx"))) {
      const source = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of source.statements) {
        if (
          !ts.isImportDeclaration(node) ||
          !ts.isStringLiteral(node.moduleSpecifier) ||
          node.moduleSpecifier.text !== "lucide-react"
        )
          continue;
        const bindings = node.importClause?.namedBindings;
        if (bindings && ts.isNamedImports(bindings))
          for (const icon of bindings.elements)
            expect((icon.propertyName || icon.name).text, path).not.toMatch(
              /Arrow|Chevron|Check|Navigation|Rotate|Undo|Redo|ExternalLink|Corner|Trending|Send/,
            );
      }
    }
  });
});
