import test from "node:test";
import assert from "node:assert/strict";
import { createInquirySubmission } from "../src/lib/inquiry-submission.ts";
import { emptyInquiry } from "../src/lib/order-inquiry.ts";
const id = "11111111-1111-4111-8111-111111111111";
const today = "2026-11-14";
const values = {
  ...emptyInquiry(),
  purpose: "everyday",
  everydayDetails: "Two packs",
  name: "Test",
  phone: "6045550100",
  date: today,
  allergies: "no",
};
const received = {
  status: "received",
  orderId: `ORD-${id}`,
  duplicate: false,
  orderConfirmed: false,
};
test("invalid submission does not allocate identity or send", async () => {
  let calls = 0;
  const session = createInquirySubmission(
    () => {
      calls++;
      return { send: async () => received };
    },
    () => {
      calls++;
      return id;
    },
  );
  assert.equal(
    (await session.submit(emptyInquiry(), "ko", today)).status,
    "validation",
  );
  assert.equal(calls, 0);
  assert.equal(session.edit(), true);
});
test("pending, repeated clicks and successful resubmit use one attempt", async () => {
  let sends = 0,
    ids = 0,
    release;
  const session = createInquirySubmission(
    () => ({
      send: () => {
        sends++;
        return new Promise((resolve) => {
          release = resolve;
        });
      },
    }),
    () => {
      ids++;
      return id;
    },
  );
  const a = session.submit(values, "en", today),
    b = session.submit(values, "en", today);
  assert.equal(a, b);
  assert.equal(session.getState().status, "pending");
  assert.equal(session.edit(), false);
  await Promise.resolve();
  release(received);
  assert.deepEqual(await a, received);
  await session.submit(values, "en", today);
  assert.equal(sends, 1);
  assert.equal(ids, 1);
  assert.equal(session.edit(), false);
});
test("unknown outcome locks editing and retries the original attempt despite changed draft", async () => {
  let sends = 0,
    created = 0;
  const captured = [];
  const session = createInquirySubmission(
    (payload) => {
      created++;
      captured.push(payload);
      return {
        send: async () =>
          ++sends === 1
            ? { status: "unknown" }
            : { ...received, duplicate: true },
      };
    },
    () => id,
  );
  await session.submit(values, "en", today);
  assert.equal(session.edit(), false);
  await session.submit({ ...values, name: "Changed" }, "en", today);
  assert.equal(sends, 1);
  assert.equal((await session.retry()).duplicate, true);
  assert.equal(created, 1);
  assert.equal(captured[0].customerName, "Test");
});
test("rejected input can be edited, but an earlier unknown outcome cannot be cleared by a later rejection", async () => {
  const s = createInquirySubmission(
    () => ({
      send: async () => ({ status: "rejected", code: "INVALID_PHONE" }),
    }),
    () => id,
  );
  await s.submit(values, "en", today);
  assert.equal(s.edit(), true);
  assert.equal(s.getState().status, "idle");
  let n = 0;
  const ambiguous = createInquirySubmission(
    () => ({
      send: async () =>
        ++n === 1
          ? { status: "unknown" }
          : { status: "rejected", code: "INVALID_PICKUP_DATE" },
    }),
    () => id,
  );
  await ambiguous.submit(values, "en", today);
  assert.equal((await ambiguous.retry()).status, "unknown");
  assert.equal(ambiguous.edit(), false);
});
test("transport exceptions preserve unknown status without automatic retry", async () => {
  let n = 0;
  const s = createInquirySubmission(
    () => ({
      send: async () => {
        n++;
        throw Error("offline");
      },
    }),
    () => id,
  );
  assert.equal((await s.submit(values, "ko", today)).status, "unknown");
  assert.equal(n, 1);
  assert.equal((await s.retry()).status, "unknown");
  assert.equal(n, 2);
});
test("honeypot reaches wire payload and stays unchanged through uncertain retries", async () => {
  const captured = [];
  let sends = 0;
  const session = createInquirySubmission(
    (payload) => {
      captured.push(payload);
      return {
        send: async () => {
          sends++;
          return { status: "unknown" };
        },
      };
    },
    () => id,
  );
  await session.submit(values, "ko", today, "synthetic-trap");
  await session.submit(values, "ko", today, "");
  await session.retry();
  assert.equal(captured.length, 1);
  assert.equal(captured[0].website, "synthetic-trap");
  assert.equal(captured[0].requestId, id);
  assert.equal(sends, 2);
});
