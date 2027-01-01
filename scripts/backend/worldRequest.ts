export const workflow = process.env.GITHUB_ACTIONS === "true";
const endpoint = "https://www.ezjobs.company/api/world";
export async function request(suffix: string, body?: object) {
  const url = new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL!);
  url.searchParams.set("audience", endpoint);
  const credentials = await fetch(url, {
    headers: {
      authorization: "Bearer " + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN,
    },
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!credentials.ok) throw Error("Runner identity unavailable");
  const { value } = await credentials.json();
  const result = await fetch(endpoint + suffix, {
    method: body ? "POST" : "GET",
    headers: {
      authorization: "Bearer " + value,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (!result.ok)
    throw Object.assign(Error("Index service error " + suffix + " " + result.status), { status: result.status });
  return result.json();
}
