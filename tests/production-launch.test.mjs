import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolveProductionLaunch } from "../src/lib/production-launch.ts";
import { createProductionSubmission } from "../src/lib/production-submission.ts";
import { emptyInquiry } from "../src/lib/order-inquiry.ts";
const endpoint = "https://script.google.com/macros/s/mock-production/exec";
const env = {
  CF_PAGES: "1",
  CF_PAGES_BRANCH: "main",
  ORDER_SUBMISSIONS_ENABLED: "true",
  ORDER_APPS_SCRIPT_URL: endpoint,
  ORDER_APPS_SCRIPT_SHA256: createHash("sha256").update(endpoint).digest("hex"),
  ORDER_PRODUCTION_ORIGIN: "https://seven-korean-bakery.pages.dev",
};
const id = "11111111-1111-4111-8111-111111111111";
const values = {
  ...emptyInquiry(),
  purpose: "everyday",
  everydayDetails: "Mock only",
  name: "Test",
  phone: "6045550100",
  date: "2099-01-01",
  allergies: "no",
};
test("every explicit production launch setting is required; no partial activation", () => {
  assert.equal(resolveProductionLaunch({}), null);
  for (const key of Object.keys(env))
    assert.equal(
      resolveProductionLaunch({ ...env, [key]: undefined }),
      null,
      key,
    );
  for (const v of ["false", "1", "TRUE", "", " true "])
    assert.equal(
      resolveProductionLaunch({ ...env, ORDER_SUBMISSIONS_ENABLED: v }),
      null,
    );
  for (const branch of [
    "feature/apps-script-integration",
    "feature/other",
    "Main",
  ])
    assert.equal(
      resolveProductionLaunch({ ...env, CF_PAGES_BRANCH: branch }),
      null,
    );
  assert.deepEqual(resolveProductionLaunch(env), {
    endpoint,
    origin: env.ORDER_PRODUCTION_ORIGIN,
  });
});
test("malformed endpoints, mismatched fingerprints and preview origins fail closed", () => {
  for (const url of [
    endpoint + "?x=1",
    endpoint + "#test",
    endpoint.replace("/exec", "/dev"),
    "http://example.com",
    endpoint.replace("script.google.com", "script.google.com.evil.invalid"),
  ])
    assert.equal(
      resolveProductionLaunch({ ...env, ORDER_APPS_SCRIPT_URL: url }),
      null,
    );
  assert.equal(
    resolveProductionLaunch({
      ...env,
      ORDER_APPS_SCRIPT_SHA256: "0".repeat(64),
    }),
    null,
  );
  for (const origin of [
    "http://seven-korean-bakery.pages.dev",
    "https://12345678.seven-korean-bakery.pages.dev",
    "https://example.com/path",
    "https://user:pass@example.com",
    "https://localhost",
    "https://example.com:444",
  ])
    assert.equal(
      resolveProductionLaunch({ ...env, ORDER_PRODUCTION_ORIGIN: origin }),
      null,
    );
});
test("disabled configuration creates no session, identity or network call", () => {
  const fail = () => {
    throw Error("must not run");
  };
  assert.equal(createProductionSubmission(null, fail, fail, fail), null);
});
test("enabled mock session preserves validation, honeypot and immutable UUID/body across retry", async () => {
  const bodies = [];
  let ids = 0;
  const session = createProductionSubmission(
    resolveProductionLaunch(env),
    () => env.ORDER_PRODUCTION_ORIGIN,
    async (_, options) => {
      bodies.push(options.body);
      if (bodies.length === 1) throw Error("lost acknowledgement");
      return new Response(
        JSON.stringify({ ok: true, orderId: "ORD-" + id, duplicate: true }),
        { headers: { "content-type": "application/json" } },
      );
    },
    () => {
      ids++;
      return id;
    },
  );
  assert.equal(
    (await session.submit(emptyInquiry(), "ko", "2026-11-28")).status,
    "validation",
  );
  assert.equal(ids, 0);
  assert.equal(
    (await session.submit(values, "ko", "2026-11-28", "")).status,
    "unknown",
  );
  assert.equal(session.edit(), false);
  await session.submit(
    { ...values, name: "Changed" },
    "en",
    "2026-11-28",
    "trap",
  );
  assert.equal((await session.retry()).status, "received");
  assert.equal(ids, 1);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[0], bodies[1]);
  assert.equal(JSON.parse(bodies[0]).website, "");
  assert.equal(JSON.parse(bodies[0]).language, "ko");
});
test("copied launch config cannot send from Preview or other origins", async () => {
  let calls = 0;
  const session = createProductionSubmission(
    resolveProductionLaunch(env),
    () => "https://12345678.seven-korean-bakery.pages.dev",
    async () => {
      calls++;
      throw Error();
    },
  );
  assert.equal(
    (await session.submit(values, "en", "2026-11-28")).status,
    "unknown",
  );
  assert.equal(calls, 0);
});
test("known TEST endpoint cannot be configured as production even with matching fingerprint", () => {
  const url =
    "https://script.google.com/macros/s/AKfycbwuosb1JHPoPgWlAqCZlZnR5tst9423t0-lLs6c70ii-9A2C7I1wUuD0NjUUc8AatvElA/exec";
  assert.equal(
    resolveProductionLaunch({
      ...env,
      ORDER_APPS_SCRIPT_URL: url,
      ORDER_APPS_SCRIPT_SHA256: createHash("sha256").update(url).digest("hex"),
    }),
    null,
  );
});
