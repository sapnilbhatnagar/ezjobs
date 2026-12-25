// Run with node scripts/verify-cv.mjs. Use a blank local page, no account, analytics or product API.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { strToU8, zipSync } from "fflate";
import puppeteer from "puppeteer";
import { build, preview } from "vite";

const contact = { name: "Taylor Example", email: "fixture.cv+testing@example.invalid", phone: "+44 7700 900123" };
// The PDF can split the initial fi ligature into its own text run. Keep the whole email intact.
const lines = ["Curriculum Vitae", ...Object.values(contact), "TypeScript SQL"];
const docx = (xml) => Buffer.from(zipSync({
  "[Content_Types].xml": strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/></Types>`),
  "_rels/.rels": strToU8(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`),
  "word/document.xml": strToU8(xml),
})).toString("base64");
const xml = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
  ${lines.map(line => `<w:p><w:r><w:t>${line.slice(0, 3)}</w:t></w:r><w:r><w:t>${line.slice(3)}</w:t></w:r></w:p>`).join("")}
</w:body></w:document>`;

const outDir = await mkdtemp(join(tmpdir(), "ezjobs-cv-"));
let browser, server;
try {
  // Build the real worker and parser separately from the product and keep them out of dist/.
  const options = { configFile: false, envFile: false, publicDir: false, logLevel: "error" };
  const bundle = await build({
    ...options,
    build: {
      outDir, target: "es2022", minify: false,
      rollupOptions: { input: "src/lib/cv.ts", preserveEntrySignatures: "strict", output: { entryFileNames: "cv.js" } },
    },
  });
  const headers = { "Content-Security-Policy": "connect-src 'none'" };
  server = await preview({ ...options, build: { outDir }, preview: { host: "127.0.0.1", headers } });
  const origin = new URL(server.resolvedUrls.local[0]).origin;
  const assets = new Set(bundle.output.map(file => origin + "/" + file.fileName));
  browser = await puppeteer.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Permit only static dependencies. Reject any upload, third-party request or contact data in a URL/header.
  await page.setRequestInterception(true);
  page.on("request", request => {
    if (request.url() === origin + "/" && request.isNavigationRequest() && request.method() === "GET") {
      return request.respond({
        status: 200, contentType: "text/html", headers,
        body: '<!doctype html><link rel="icon" href="data:,"><body></body>',
      });
    }
    if (assets.has(request.url()) && request.method() === "GET" && !request.hasPostData() &&
        !/Taylor|fixture\.cv|900123/i.test(JSON.stringify(request.headers()))) return request.continue();
    errors.push("Unexpected request during local parsing");
    return request.abort();
  });
  await page.goto(origin);
  await page.evaluate(content => {
    window.blockedConnections = 0;
    document.addEventListener("securitypolicyviolation", () => window.blockedConnections++);
    for (const line of content) {
      const p = document.createElement("p");
      p.textContent = line;
      document.body.append(p);
    }
  }, lines);
  const pdf = Buffer.from(await page.pdf()).toString("base64");
  const result = await page.evaluate(async ({ pdf, word, invalid, text }) => {
    const { readCV, contactDetails, sharedTerms } = await import("/cv.js");
    const bytes = base64 => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    const parsed = [];
    for (const [name, content] of [["cv.PDF", bytes(pdf)], ["cv.docx", bytes(word)], ["cv.txt", text]]) {
      const read = await readCV(new File([content], name));
      parsed.push({ name, contact: contactDetails(read), matches: sharedTerms(read, "SQL, TypeScript, Java and SQL") });
    }
    const rejected = [];
    for (const [name, content] of [
      ["empty.txt", ""], ["large.txt", new Uint8Array(5 * 1024 * 1024 + 1)], ["unsupported.doc", text],
      ["binary.txt", "not\0text"], ["broken.pdf", "not a PDF"], ["broken.docx", "not a ZIP"],
      ...invalid.map((data, i) => ["invalid" + i + ".docx", bytes(data)]),
    ]) {
      try {
        await readCV(new File([content], name));
      } catch (error) {
        rejected.push([name, error.message]);
      }
    }
    const long = await readCV(new File(["a".repeat(60_001)], "long.txt"));
    return { parsed, rejected, length: long.length };
  }, {
    pdf, word: docx(xml), text: lines.join("\n"),
    invalid: [docx("<broken>"), docx("<!DOCTYPE document>" + xml), docx(xml + " ".repeat(3_000_001))],
  });
  assert.deepEqual(errors, []);
  assert.equal(await page.evaluate(() => window.blockedConnections), 0, "No network connections attempted");
  assert.equal(result.length, 60_000, "Bound extracted CV text");
  for (const parsed of result.parsed) {
    assert.deepEqual(parsed.contact, contact, parsed.name + " contact details");
    assert.deepEqual(parsed.matches, ["sql", "typescript"], parsed.name + " term matching");
  }
  assert.equal(result.rejected.length, 9, "Every invalid file should be rejected");
  for (const [name, message] of result.rejected) {
    assert.match(message, /non-empty CV|Choose a PDF|couldn’t read this CV/, name);
  }
  console.log("CV parser passed for PDF, DOCX, text and nine invalid files. Only local script requests observed.");
} finally {
  await browser?.close();
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}
