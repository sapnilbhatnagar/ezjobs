// The job index's private store on Cloudflare. Reached only from the scheduled workflow on main,
// with GitHub's own short-lived identity. There is no stored credential to leak.
export const INDEX = "https://ezjobs-index.sapnilbhatnagar07.workers.dev";
let identity: { value: string; until: number } | undefined;
async function token() {
  if (identity && identity.until > Date.now()) return identity.value;
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL!);
  url.searchParams.set("audience", INDEX);
  const res = await fetch(url, { headers: { authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN }, redirect: "error" });
  if (!res.ok) throw Error("Runner identity unavailable");
  identity = { value: (await res.json()).value, until: Date.now() + 180000 };
  return identity.value;
}
export async function store(path: string, init: { method?: string; body?: Uint8Array | string; optional?: boolean } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(INDEX + path, { method: init.method ?? "GET", body: init.body as BodyInit, headers: { authorization: "Bearer " + (await token()) }, redirect: "error", signal: AbortSignal.timeout(90000) });
      if (res.status === 404 && init.optional) return null;
      if (res.ok) return new Uint8Array(await res.arrayBuffer());
      if (res.status < 500 || attempt === 3) throw Object.assign(Error("Index store " + path + " " + res.status), { final: true });
    } catch (error) {
      if ((error as { final?: boolean }).final || attempt === 3) throw error;
    }
    await new Promise((done) => setTimeout(done, 3000 * 2 ** attempt));
  }
}
const size = 1_800_000;
export async function loadState(name: string) {
  const head = await store("/private/" + name, { optional: true });
  if (!head) return null;
  const { parts, version } = JSON.parse(Buffer.from(head).toString("utf8")) as { parts: number; version: string };
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < parts; i++) chunks.push((await store(`/private/${name}/${version}/${i}`))!);
  return Buffer.concat(chunks);
}
export async function saveState(name: string, data: Uint8Array) {
  const version = Date.now().toString(36), parts = Math.max(1, Math.ceil(data.length / size));
  for (let i = 0; i < parts; i++) await store(`/private/${name}/${version}/${i}`, { method: "PUT", body: data.subarray(i * size, (i + 1) * size) });
  await store("/private/" + name, { method: "PUT", body: JSON.stringify({ parts, version }) });
}
