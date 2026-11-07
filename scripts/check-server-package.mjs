// Run after `vercel build --prod`: execute the emitted functions with native ESM.
// This catches extension resolution failures hidden by the source test runner.
import assert from "node:assert/strict";
for (const [kind, method, expected] of [
  ["catalogue", "POST", 405],
  ["ingest", "GET", 401],
  ["health", "GET", 401],
  ["account", "POST", 405],
  ["billing", "GET", 405],
  ["stripe-webhook", "GET", 405],
]) {
  const { default: handler } = await import(
    `../.vercel/output/functions/api/${kind}.func/api/${kind}.js`
  );
  const headers = new Map(),
    response = {
      statusCode: 200,
      setHeader(key, value) {
        headers.set(key, value);
      },
      end() {},
    };
  await handler({ method, url: `/api/${kind}`, headers: {} }, response);
  assert.equal(response.statusCode, expected);
  console.log(
    `Packaged ${kind} handler loads and enforces its request boundary (${expected}).`,
  );
}
