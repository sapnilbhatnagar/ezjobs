import { mkdir, readFile, writeFile } from "node:fs/promises";
import ts from "typescript";
import { strToU8, zipSync } from "fflate";

const files = {};
for (const name of ["manifest.json", "worker.js", "ezjobs.js", "portal.js"]) {
  files[name] = new Uint8Array(await readFile("extension/" + name));
}
const source = await readFile("shared/extensionTarget.ts", "utf8");
files["extensionTarget.js"] = strToU8(ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText);

await mkdir("dist", { recursive: true });
await writeFile("dist/ezjobs-apply.zip", zipSync(files, { mtime: new Date(2026, 11, 25) }));
