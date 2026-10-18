export async function serviceRpc<T>(
  name: string,
  args: Record<string, unknown>,
  timeoutMs = 30000,
): Promise<T> {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw Error("source_service_not_configured");
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    let code = String(response.status);
    try {
      code = (await response.json()).code ?? code;
    } catch {}
    throw Error(`source_rpc_${name}_${code}`);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}
