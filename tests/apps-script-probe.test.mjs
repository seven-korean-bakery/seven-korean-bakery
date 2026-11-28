import test from "node:test";
import assert from "node:assert/strict";
import { createProbe } from "../scripts/apps-script-probe/transport.mjs";
const endpoint = "https://script.google.com/macros/s/test-deployment/exec";
const response = () =>
  new Response('{"ok":true}', {
    headers: { "content-type": "application/json" },
  });
test("rejects unsafe endpoints and invalid fixtures", () => {
  for (const url of [
    "http://example.com",
    "https://script.google.com/macros/s/test/dev",
  ])
    assert.throws(() => createProbe(url, {}));
  for (const fixture of [null, [], "test"])
    assert.throws(() => createProbe(endpoint, fixture));
});
test("freezes fixture and UUID across retries, coalesces simultaneous clicks", async () => {
  let ids = 0;
  const fixture = { dryRun: true };
  const probe = createProbe(endpoint, fixture, () => `uuid-${++ids}`);
  fixture.dryRun = false;
  const calls = [];
  const fetcher = async (url, options) => {
    calls.push(options);
    return response();
  };
  const first = probe.send(fetcher);
  const second = probe.send(fetcher);
  assert.equal(first, second);
  await first;
  await probe.send(fetcher);
  assert.equal(ids, 1);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].body, calls[1].body);
  assert.equal(JSON.parse(calls[0].body).dryRun, true);
  assert.equal(calls[0].mode, "cors");
  assert.equal(calls[0].credentials, "omit");
});
test("readable JSON never claims order acceptance", async () => {
  const result = await createProbe(endpoint, {}).send(async () => response());
  assert.equal(result.transport, "readable-json");
  assert.equal(result.orderAccepted, "UNVERIFIED");
});
test("HTTP errors, HTML, malformed JSON, invalid objects and network errors fail", async () => {
  for (const fetcher of [
    async () => new Response("{}", { status: 500 }),
    async () => new Response("<html>Login</html>"),
    async () =>
      new Response("bad", { headers: { "content-type": "application/json" } }),
    async () =>
      new Response("null", { headers: { "content-type": "application/json" } }),
    async () => {
      throw new TypeError("network");
    },
    async () => ({ ok: true, type: "opaque" }),
  ])
    await assert.rejects(createProbe(endpoint, {}).send(fetcher));
});

test("diagnostic exposes only boolean outcome and recognized error codes", async () => {
  const probe = createProbe(endpoint, {});
  const result = await probe.send(
    async () =>
      new Response(
        JSON.stringify({ ok: false, error: "INVALID_ORDER_PURPOSE" }),
        { headers: { "content-type": "application/json" } },
      ),
  );
  assert.equal(result.applicationOk, false);
  assert.equal(result.applicationError, "INVALID_ORDER_PURPOSE");
  assert.equal(result.orderAccepted, "UNVERIFIED");
  const redacted = await probe.send(
    async () =>
      new Response(
        JSON.stringify({ ok: "private", error: "private customer detail" }),
        { headers: { "content-type": "application/json" } },
      ),
  );
  assert.equal(redacted.applicationOk, null);
  assert.equal(redacted.applicationError, null);
});
