import { timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
export function json(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(body));
}
export function operatorAuthorised(req: IncomingMessage) {
  const key = process.env.CRON_SECRET,
    provided = req.headers.authorization ?? "",
    expected = `Bearer ${key ?? ""}`;
  return (
    !!key &&
    Buffer.byteLength(provided) === Buffer.byteLength(expected) &&
    timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
  );
}
export async function readObject(
  req: IncomingMessage,
  max = 2048,
): Promise<Record<string, unknown>> {
  if (!req.headers["content-type"]?.startsWith("application/json"))
    throw Error("invalid_body");
  const parsed = (req as IncomingMessage & { body?: unknown }).body;
  let text: string;
  if (parsed !== undefined)
    text = typeof parsed === "string" ? parsed : JSON.stringify(parsed);
  else {
    const chunks: Buffer[] = [];
    let bytes = 0;
    for await (const chunk of req) {
      const buffer = Buffer.from(chunk);
      bytes += buffer.length;
      if (bytes > max) throw Error("invalid_body");
      chunks.push(buffer);
    }
    text = Buffer.concat(chunks).toString("utf8");
  }
  if (Buffer.byteLength(text) > max) throw Error("invalid_body");
  const data = JSON.parse(text);
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error("invalid_body");
  return data;
}
