// One reading of a search, used by the index and by the browser when it joins two lists.
const letters: Record<string, string> = { ß: "ss", ø: "o", ł: "l", đ: "d", æ: "ae" };
export const fold = (text: string) => text.toLowerCase().replace(/[ßøłđæ]/g, (c) => letters[c]).normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const stop = new Set(["a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with", "job", "jobs"]);
/** "engineers", "engineering" and "management" also find "engineer" and "manager". */
const stem = (word: string) => (/^[a-z]{8,}ing$/.test(word) ? word.slice(0, -3) : word === "management" || /^[a-z]{7,}ment$/.test(word) ? word.slice(0, -4) : /^[a-z]{4,}s$/.test(word) && !word.endsWith("ss") ? word.slice(0, -1) : word);
/** The words a title, employer or town has to start with. Quotes match as typed, -word is left out. */
export function searchWords(query: string) {
  return [...fold(query).matchAll(/(-?)"([^"]+)"|(\S+)/g)].flatMap((m) => {
    const raw = m[2] ?? m[3];
    if (m[1] || raw.startsWith("-")) return [];
    const word = raw.replace(/^[^a-z0-9]+|[^a-z0-9+#]+$/g, "");
    return word && (m[2] || !stop.has(word)) ? [m[2] ? word : stem(word)] : [];
  }).slice(0, 8);
}
/** Whether every word starts a word of the title. */
export function titleHas(title: string, words: string[]) {
  const text = " " + fold(title).replace(/[^a-z0-9+#.]+/g, " ");
  return words.length > 0 && words.every((w) => text.includes(" " + w.replace(/[^a-z0-9+#.]+/g, " ")));
}
