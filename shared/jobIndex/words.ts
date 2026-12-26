// One reading of a search, used by the index and by the browser when it joins two lists.
const letters: Record<string, string> = { ß: "ss", ø: "o", ł: "l", đ: "d", æ: "ae" };
export const fold = (text: string) => text.toLowerCase().replace(/[ßøłđæ]/g, (c) => letters[c]).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const stop = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with", "job", "jobs"]);
/** "engineers", "engineering" and "management" also find "engineer" and "manager". */
const stem = (word: string) => (/^[a-z]{8,}ing$/.test(word) ? word.slice(0, -3) : word === "management" || /^[a-z]{7,}ment$/.test(word) ? word.slice(0, -4) : /^[a-z]{4,}s$/.test(word) && !word.endsWith("ss") ? word.slice(0, -1) : word);
/** Split once so a quoted exclusion stays together. Only positives affect ranking. */
export function searchTerms(query: string) {
  const words: string[] = [], excluded: string[] = [];
  for (const match of fold(query).matchAll(/(-?)"([^"]+)"|(\S+)/g)) {
    const raw = match[2] ?? match[3];
    const word = raw.replace(/^[^a-z0-9]+|[^a-z0-9+#]+$/g, "");
    if (!word || (!match[2] && stop.has(word))) continue;
    const terms = match[1] || raw.startsWith("-") ? excluded : words;
    if (terms.length < 8) terms.push(match[2] ? word : stem(word));
  }
  return { words, excluded };
}

export function searchWords(query: string) {
  return searchTerms(query).words;
}
/** Whether every word starts a word of the title. */
export function titleHas(title: string, words: string[]) {
  const text = " " + fold(title).replace(/[^a-z0-9+#.]+/g, " ");
  return words.length > 0 && words.every((w) => text.includes(" " + w.replace(/[^a-z0-9+#.]+/g, " ")));
}
