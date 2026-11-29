import test from "node:test";
import assert from "node:assert/strict";
import { emptyInquiry } from "../src/lib/order-inquiry.ts";
import {
  prepareAppsScriptOrder,
  createAppsScriptAttempt,
} from "../src/lib/apps-script-order.ts";
const id = "11111111-1111-4111-8111-111111111111";
const today = "2026-11-14";
const base = {
  ...emptyInquiry(),
  name: " Test ",
  phone: "604-555-0100",
  date: today,
  allergies: "no",
};
const samples = [
  {
    ...base,
    purpose: "event",
    eventType: "other",
    eventOther: "Graduation",
    eventCount: "20",
    eventCountUnit: "guests",
    products: "Rice cakes",
  },
  { ...base, purpose: "everyday", everydayDetails: "Two packs" },
  {
    ...base,
    purpose: "favors",
    quantity: "10",
    budget: "8-10",
    lidPrinting: "yes",
    printedMessage: "Thank you",
  },
];
const prepare = (values = samples[0], language = "en") =>
  prepareAppsScriptOrder(values, language, today, () => id);
const endpoint = "https://script.google.com/macros/s/test-only/exec";
const json = (value) =>
  new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
  });
const saved = { ok: true, orderId: `ORD-${id}`, duplicate: false };
test("all three literal wire contracts match provided normalizeOrder_ keys", () => {
  const expected = [
    {
      orderPurpose: "event",
      event: {
        type: "other",
        description: "Graduation",
        count: 20,
        countUnit: "guests",
        products: "Rice cakes",
      },
    },
    { orderPurpose: "everyday", everyday: { details: "Two packs" } },
    {
      orderPurpose: "favors",
      favors: {
        quantity: 10,
        budget: "8-10",
        printing: { choice: "yes", message: "Thank you" },
      },
    },
  ];
  for (let i = 0; i < samples.length; i++)
    for (const language of ["ko", "en"]) {
      const result = prepare(samples[i], language);
      assert.equal(result.success, true);
      assert.deepEqual(result.payload, {
        requestId: id,
        customerName: "Test",
        phone: base.phone,
        email: "",
        language,
        pickupDate: today,
        pickupTime: "",
        requests: "",
        allergy: { status: "no" },
        website: "",
        ...expected[i],
      });
    }
});
test("strict backend limits reject inputs before generating UUID", () => {
  const cases = [
    [samples[0], "name", "x".repeat(101)],
    [
      samples[0],
      "phone",
      " ".repeat(20) + "604-555-0100" + " ".repeat(20) + "1",
    ],
    [samples[0], "eventOther", "x".repeat(101)],
    [samples[0], "products", "x".repeat(201)],
    [samples[0], "eventCount", "100001"],
    [samples[2], "quantity", "100001"],
    [
      { ...samples[1], allergies: "unsure" },
      "allergyDetails",
      "x".repeat(1001),
    ],
    [samples[1], "date", "2026-11-13"],
    [samples[1], "email", "bad"],
    [samples[2], "budget", "cheap"],
  ];
  for (const [value, field, text] of cases) {
    let calls = 0;
    const result = prepareAppsScriptOrder(
      { ...value, [field]: text },
      "ko",
      today,
      () => {
        calls++;
        return id;
      },
    );
    assert.equal(result.success, false, field);
    assert.ok(result.errors[field], field);
    assert.equal(calls, 0);
  }
  assert.throws(() => prepare(samples[0], "fr"));
  assert.throws(() =>
    prepareAppsScriptOrder(samples[0], "en", today, () => "not-a-uuid"),
  );
});
test("conditional data is excluded, allergy and budget enums preserved", () => {
  const result = prepare({
    ...samples[1],
    allergies: "unsure",
    allergyDetails: " Discuss nuts ",
    eventOther: "stale",
    printedMessage: "stale",
  });
  assert.deepEqual(result.payload.allergy, {
    status: "unsure",
    details: "Discuss nuts",
  });
  assert.equal("event" in result.payload, false);
  assert.equal("favors" in result.payload, false);
  for (const budget of ["8-10", "10-15", "15-20", "20+", "consultation"])
    for (const lidPrinting of ["yes", "no", "unsure"]) {
      const p = prepare({ ...samples[2], budget, lidPrinting }).payload;
      assert.equal(p.favors.budget, budget);
      assert.equal("message" in p.favors.printing, lidPrinting === "yes");
    }
});
test("simultaneous sends coalesce; saved response is cached without another POST", async () => {
  const attempt = createAppsScriptAttempt(prepare().payload);
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return json(saved);
  };
  const a = attempt.send(endpoint, fetcher),
    b = attempt.send(endpoint, fetcher);
  assert.equal(a, b);
  assert.deepEqual(await a, {
    status: "received",
    orderId: saved.orderId,
    duplicate: false,
    orderConfirmed: false,
  });
  await attempt.send(endpoint, fetcher);
  assert.equal(calls, 1);
});
test("unknown result can be retried with immutable body and UUID; duplicate response accepted", async () => {
  const payload = prepare().payload;
  const attempt = createAppsScriptAttempt(payload);
  payload.customerName = "Changed";
  const bodies = [];
  assert.deepEqual(
    await attempt.send(endpoint, async (_, options) => {
      bodies.push(options.body);
      throw Error("timeout");
    }),
    { status: "unknown" },
  );
  const result = await attempt.send(endpoint, async (_, options) => {
    bodies.push(options.body);
    return json({ ...saved, duplicate: true });
  });
  assert.equal(result.status, "received");
  assert.equal(result.duplicate, true);
  assert.equal(bodies[0], bodies[1]);
  assert.equal(JSON.parse(bodies[0]).customerName, "Test");
  await assert.rejects(
    attempt.send(endpoint.replace("test-only", "different")),
  );
});
test("honeypot success, mismatched ID, missing duplicate and temporary errors never imply saved", async () => {
  for (const result of [
    { ok: true },
    { ...saved, orderId: "ORD-wrong" },
    { ok: true, orderId: saved.orderId },
    { ok: false, error: "TEMPORARY_ERROR" },
    null,
    [],
  ])
    assert.deepEqual(
      await createAppsScriptAttempt(prepare().payload).send(
        endpoint,
        async () => json(result),
      ),
      { status: "unknown" },
    );
  for (const error of ["INVALID_PHONE", "RATE_LIMITED"])
    assert.deepEqual(
      await createAppsScriptAttempt(prepare().payload).send(
        endpoint,
        async () => json({ ok: false, error }),
      ),
      { status: "rejected", code: error },
    );
});
test("HTTP, non-JSON, unreadable, malformed and network responses remain unknown", async () => {
  for (const fetcher of [
    async () => new Response("", { status: 503 }),
    async () => new Response("<html>Sign in</html>"),
    async () => ({ ok: true, type: "opaque" }),
    async () =>
      new Response("{", { headers: { "content-type": "application/json" } }),
    async () => {
      throw Error("offline");
    },
  ])
    assert.deepEqual(
      await createAppsScriptAttempt(prepare().payload).send(endpoint, fetcher),
      { status: "unknown" },
    );
});
test("honeypot is passed for every purpose and never treated as a receipt", async () => {
  for (const sample of samples)
    for (const locale of ["ko", "en"]) {
      const mapped = prepareAppsScriptOrder(
        sample,
        locale,
        today,
        () => id,
        "trap",
      );
      assert.equal(mapped.payload.website, "trap");
      const result = await createAppsScriptAttempt(mapped.payload).send(
        endpoint,
        async (_, options) => {
          assert.equal(JSON.parse(options.body).website, "trap");
          return json({ ok: true });
        },
      );
      assert.equal(result.status, "unknown");
    }
});
