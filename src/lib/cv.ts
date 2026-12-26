import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

export function contactDetails(text: string): Contact {
  const header = text.slice(0, 3000).normalize("NFKC");
  const name = header.split(/[\n|•]/).slice(0, 5)
    .map(line => line.trim().replace(/^(?:full )?name\s*:\s*/i, ""))
    .find(line => /^[\p{L}\p{M}][\p{L}\p{M}.'’-]*(?: +[\p{L}\p{M}.'’-]+){1,4}$/u.test(line)
      && !/^(?:curriculum vitae|professional summary|work experience|contact details|resume|résumé|cover letter)$/i.test(line)) ?? "";
  const email = header.match(/[\w.+%-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] ?? "";
  const phone = header.match(/(?:^|[^\w])((?:\+|\()?\d[\d ().-]{6,25}\d)(?!\w)/gm)
    ?.map(s => s.replace(/^[^+\d(]+/, "").trim())
    .find(s => /^(?:\D*\d){9,15}$/.test(s) && !/^\d{4}\s*-\s*\d{4}$/.test(s)) ?? "";
  return { name, email, phone };
}

// Keep technical punctuation. Only count phrases seen together in both documents.
function terms(text: string) {
  const clean = text.normalize("NFKC").toLowerCase().replace(/\S+@\S+|https?:\/\/\S+/g, " ").replace(/\s+/g, " ");
  return new Set(clean.match(/\b(?:power bi|machine learning|user research|project management|product management|customer success|data analysis|customer service|business development|financial modelling|social media)\b|\.net\b|\p{L}[\p{L}\d]*(?:\.[\p{L}\d]+)*(?:\+\+|#)?/gu));
}

const common = new Set("this that with from your have about other their team work working years role will skills experience looking strong ability business based into also through company including would across join more using must what where they which world time people should successful candidate opportunity required responsibilities within excellent needs someone".split(" "));
const skill = /^(?:ai|ml|sql|aws|gcp|c\+\+|c#|api|ux|ui|crm|seo|b2b|b2c|sap|ios|php|css|html|etl|\.net|node\.js|react|python|java|javascript|typescript|excel|tableau|figma|salesforce|kubernetes|terraform|rust|docker|postgresql|jira)$/;

export function sharedTerms(cv: string, description: string) {
  const found = terms(cv);
  const priority = (t: string) => t.includes(" ") || skill.test(t);
  return [...terms(description)].filter(t => found.has(t) && !common.has(t) && (priority(t) || t.length >= 4))
    .sort((a, b) => Number(priority(b)) - Number(priority(a))).slice(0, 10);
}

async function pdfText(file: File) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = workerUrl;
  const task = pdf.getDocument({
    data: await file.arrayBuffer(), disableFontFace: true, useWorkerFetch: false,
    useWasm: false, stopAtErrors: true,
  });
  const timer = setTimeout(() => void task.destroy(), 15000);
  try {
    const doc = await task.promise;
    let text = "";
    for (let i = 1; i <= Math.min(doc.numPages, 10) && text.length < 60000; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      for (const item of content.items) {
        if ("str" in item) text += item.str + (item.hasEOL ? "\n" : "");
      }
      text += "\n";
      page.cleanup();
    }
    return text;
  } finally {
    clearTimeout(timer);
    await task.destroy();
  }
}

async function docxText(file: File) {
  const { unzipSync } = await import("fflate");
  const path = "word/document.xml";
  let total = 0;
  const xml = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: entry => entry.name === path && (total += entry.originalSize) <= 3_000_000,
  })[path];
  if (!xml?.length) throw Error();
  const source = new TextDecoder().decode(xml);
  if (/<!DOCTYPE/i.test(source)) throw Error();
  const doc = new DOMParser().parseFromString(source, "application/xml");
  if (doc.querySelector("parsererror")) throw Error();
  return Array.from(doc.getElementsByTagNameNS("*", "p"), p =>
    Array.from(p.getElementsByTagNameNS("*", "t"), t => t.textContent).join(""),
  ).join("\n");
}

export async function readCV(file: File) {
  if (!file.size || file.size > 5 * 1024 * 1024) throw Error("Select a non-empty CV up to 5 MB.");
  if (!/\.(pdf|docx|txt)$/i.test(file.name)) throw Error("Choose a PDF, DOCX or text file.");
  try {
    const text = (await (/\.pdf$/i.test(file.name) ? pdfText(file) :
      /\.docx$/i.test(file.name) ? docxText(file) : file.text())).slice(0, 60000).trim();
    if (!text || text.includes("\0")) throw Error();
    return text;
  } catch {
    throw Error("We couldn’t read this CV. Try an unlocked PDF with selectable text, a DOCX or a text file.");
  }
}
