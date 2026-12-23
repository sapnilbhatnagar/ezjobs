import { SignJWT, importPKCS8 } from "jose";

export const tokenUrl = "https://oauth2.googleapis.com/token";

/** Signs in as a Google service account for one kind of access. `credentials` is JSON with client_email and private_key. */
export async function googleToken(credentials: string, scope: string, signal: AbortSignal, send: typeof fetch = fetch): Promise<string> {
  // The usual errors here can quote a piece of the key.
  const { client_email, key } = await (async () => { const { client_email, private_key } = JSON.parse(credentials); return { client_email, key: await importPKCS8(private_key, "RS256") }; })()
    .catch(() => { throw Error("google_key_unreadable"); });
  const assertion = await new SignJWT({ scope }).setProtectedHeader({ alg: "RS256" })
    .setIssuer(client_email).setAudience(tokenUrl).setIssuedAt().setExpirationTime("5m").sign(key);
  const response = await send(tokenUrl, {
    method: "POST", signal,
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!response.ok) throw Error("google_token_" + response.status);
  const { access_token } = await response.json() as { access_token?: string };
  if (!access_token) throw Error("google_missing_token");
  return access_token;
}
