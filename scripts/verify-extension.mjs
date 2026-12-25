// Run after node scripts/build-extension.mjs. Resolve the four sites to a
// loopback fixture and block every other host, including in newly opened tabs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unzipSync } from "fflate";
import puppeteer from "puppeteer";

const files = unzipSync(await readFile("dist/ezjobs-apply.zip"));
const dir = await mkdtemp(join(tmpdir(), "ezjobs-fill-"));
const source = "https://www.ezjobs.company/";
const lever = "https://jobs.lever.co/team/626c6ac7-50bb-4620-a333-179dd091b317";
const greenhouse = "https://job-boards.greenhouse.io/team/jobs/123";
const portal = (fields) => '<form id="application-form">' + fields + '<input type="checkbox" name="consent"><button>Submit</button></form>';
const app = '<form id="ezjobs-cv"><input name="name" required value="Alex Example"><input type="email" name="email" required value="alex@example.invalid"><input name="phone" value="+447700900123"><input type="file" name="cv"><button id="ezjobs-fill" type="button">Fill</button></form>';
const unexpected = [];
let server, browser;
try {
  for (const file of ["manifest.json", "worker.js", "extensionTarget.js", "ezjobs.js", "portal.js"])
    await writeFile(join(dir, file), files[file]);
  const pem = join(dir, "test.pem");
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", pem, "-out", pem, "-days", "1", "-subj", "/CN=localhost"], { stdio: "ignore" });
  const key = await readFile(pem);
  server = createServer({ key, cert: key }, (req, res) => {
    if (req.method !== "GET" || /alex|900123/i.test(req.url)) unexpected.push([req.method, req.headers.host]);
    res.setHeader("Content-Type", "text/html");
    if (req.url === "/team/jobs/456") return res.writeHead(302, { location: greenhouse }).end();
    const page = req.headers.host === "www.ezjobs.company" ? app : req.headers.host === "job-boards.greenhouse.io" ?
      portal('<input id="first_name"><input id="last_name"><input id="email"><input id="phone" type="tel" value="preserve"><input type="file" id="resume">') :
      portal('<input name="name"><input name="email" type="email"><input name="phone"><input name="resume" type="file">');
    res.end('<!doctype html><link rel="icon" href="data:,"><body>' + page + '<script>document.onsubmit=e=>{e.preventDefault();window.submitted=true}</script>');
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const hosts = ["www.ezjobs.company", "jobs.lever.co", "jobs.eu.lever.co", "job-boards.greenhouse.io"];
  const mappings = hosts.map(host => "MAP " + host + " 127.0.0.1:" + server.address().port);
  browser = await puppeteer.launch({
    enableExtensions: [dir], acceptInsecureCerts: true, pipe: true,
    args: ["--no-proxy-server", "--host-resolver-rules=" + [...mappings, "MAP * ~NOTFOUND"].join(",")],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(source);
  await page.waitForSelector("html[data-ezjobs-apply='1']");
  async function choose(url, name = "cv.pdf") {
    await page.evaluate(({ url, name }) => {
      const button = document.querySelector("#ezjobs-fill");
      button.dataset.url = url;
      window.result = "";
      button.addEventListener("ezjobs-fill-status", e => { window.result = e.detail; }, { once: true });
      const transfer = new DataTransfer();
      transfer.items.add(new File(["local fixture"], name));
      document.querySelector("input[type=file]").files = transfer.files;
    }, { url, name });
  }
  await choose(lever);
  await page.evaluate(() => document.querySelector("button").click());
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(await page.evaluate(() => window.result), "");
  await page.$eval("[name=email]", field => { field.value = "incomplete"; });
  await page.click("button");
  await page.waitForFunction(() => window.result === "failed");
  await page.$eval("[name=email]", field => { field.value = "alex@example.invalid"; });
  for (const [url, file] of [[lever, "cv.txt"], ["https://other.example/jobs/123", "cv.pdf"]]) {
    await choose(url, file);
    await page.click("button");
    await page.waitForFunction(() => window.result === "failed");
  }
  for (const url of [lever, lever.replace("jobs.", "jobs.eu."), greenhouse, greenhouse.replace("123", "456")]) {
    const redirected = url.endsWith("456");
    const destination = url.includes("lever") ? url + "/apply" : greenhouse;
    const name = url.includes("eu.") ? "cv.docx" : "cv.pdf";
    await choose(url, name);
    await page.click("button");
    const target = await browser.waitForTarget(t => t.url() === destination, { timeout: 6000 });
    const tab = await target.page();
    tab.setDefaultTimeout(6000);
    await tab.waitForSelector("#application-form");
    if (redirected) {
      await new Promise(resolve => setTimeout(resolve, 200));
      assert.equal(await tab.$eval('input[type="file"]', f => f.files.length), 0);
      assert.equal(await tab.$eval("#email", f => f.value), "");
    } else {
      await tab.waitForFunction(() => document.querySelector("input[type=file]").files.length);
      const result = await tab.evaluate(async () => {
        const [file] = document.querySelector("input[type=file]").files;
        return {
          fields: [...document.querySelectorAll('input:not([type=file],[type=checkbox])')].map(i => i.value),
          file: [file.name, await file.text()],
          consent: document.querySelector("input[type=checkbox]").checked, submitted: !!window.submitted,
        };
      });
      assert.deepEqual(result, {
        fields: url === greenhouse ? ["Alex", "Example", "alex@example.invalid", "preserve"] : ["Alex Example", "alex@example.invalid", "+447700900123"],
        file: [name, "local fixture"], consent: false, submitted: false,
      });
      await tab.reload();
      await new Promise(resolve => setTimeout(resolve, 100));
      assert.equal(await tab.$eval('input[type="file"]', f => f.files.length), 0);
    }
    await tab.close();
    await page.waitForFunction(() => window.result === "opened");
  }
  assert.deepEqual(unexpected, []);
  console.log("Extension passed on isolated US and EU Lever and Greenhouse forms, including handoff, preservation, expiry on use, redirect and submission guards.");
} finally {
  await browser?.close();
  server?.close();
  await rm(dir, { recursive: true, force: true });
}
