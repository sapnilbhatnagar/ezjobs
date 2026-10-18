// Authenticate the configured SMTP connection without sending any email.
// node --env-file=.env.local scripts/backend/verify-email.mjs
import tls from "node:tls";
import fs from "node:fs/promises";
const key = process.env.RESEND_API_KEY;
if (!key) throw Error("Configure the dedicated Resend sending key first.");
const socket = tls.connect({
  host: "smtp.resend.com",
  port: 465,
  servername: "smtp.resend.com",
  rejectUnauthorized: true,
});
socket.setTimeout(15000, () =>
  socket.destroy(Error("SMTP verification timed out.")),
);
let buffer = "",
  lines = [],
  waiter;
const ready = new Promise((resolve, reject) => {
  socket.once("secureConnect", resolve);
  socket.once("error", reject);
});
socket.on("data", (chunk) => {
  buffer += chunk.toString();
  for (;;) {
    const at = buffer.indexOf("\r\n");
    if (at < 0) break;
    const line = buffer.slice(0, at);
    buffer = buffer.slice(at + 2);
    lines.push(line);
    if (/^\d{3} /.test(line)) {
      const reply = { code: Number(line.slice(0, 3)), lines };
      lines = [];
      if (waiter) {
        const next = waiter;
        waiter = null;
        next.resolve(reply);
      } else replies.push(reply);
    }
  }
});
const replies = [];
socket.on("error", (error) => {
  waiter?.reject(error);
  waiter = null;
});
function read() {
  return replies.length
    ? Promise.resolve(replies.shift())
    : new Promise((resolve, reject) => {
        waiter = { resolve, reject };
      });
}
async function command(value, expected) {
  socket.write(value + "\r\n");
  const reply = await read();
  if (!expected.includes(reply.code))
    throw Error("SMTP step failed with status " + reply.code);
  return reply;
}
const sent = [];
try {
  await ready;
  const greeting = await read();
  if (greeting.code !== 220) throw Error("SMTP greeting failed.");
  await command("EHLO ezjobs-woad.vercel.app", [250]);
  await command(
    "AUTH PLAIN " + Buffer.from("\0resend\0" + key).toString("base64"),
    [235],
  );
  await command("QUIT", [221]);
  await fs.mkdir("test-results/production", { recursive: true });
  await fs.writeFile(
    "test-results/production/email-verification.json",
    JSON.stringify(
      {
        tlsVerified: socket.authorized,
        smtpAuthenticated: true,
        sender: "EzJobs <ezjobs@ezpost.tech>",
        sent,
        deliveryTested: false,
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      tlsVerified: true,
      smtpAuthenticated: true,
      checksAccepted: sent.length,
    }),
  );
} finally {
  socket.destroy();
}
