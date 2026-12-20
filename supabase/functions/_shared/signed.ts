import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

/** Each caller has a separate key. Bind any operation chosen by the caller
 * to the signature and ignore the request body and query parameters. */
export function signed(request: Request, key: string | undefined, scope = "") {
  const time = request.headers.get("x-ezjobs-time") ?? "";
  const signature = request.headers.get("x-ezjobs-signature") ?? "";
  return request.method === "POST" && !!key && /^[a-f0-9]{64}$/.test(key) &&
    /^\d{10}$/.test(time) && Math.abs(Date.now() / 1000 - Number(time)) <= 60 &&
    /^[a-f0-9]{64}$/.test(signature) && timingSafeEqual(
      Buffer.from(signature, "hex"),
      createHmac("sha256", key).update(scope + time).digest(),
    );
}
