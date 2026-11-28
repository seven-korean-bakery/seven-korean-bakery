import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(
  new URL("../apps-script/Intake.gs", import.meta.url),
  "utf8",
);
function harness() {
  const headers = Array.from({ length: 28 }, (_, i) => "header " + i);
  const rows = [headers],
    properties = new Map([["OWNER_EMAIL", "owner@example.invalid"]]);
  const flags = { quota: 100 },
    mail = [],
    logs = [];
  let locked = false;
  const lock = {
    tryLock() {
      if (locked || flags.busy) return false;
      locked = true;
      return true;
    },
    releaseLock() {
      locked = false;
    },
  };
  const sheet = {
    getMaxColumns: () => 28,
    getMaxRows: () => 500,
    getLastRow: () => rows.length,
    getRange(r, c, n = 1, w = 1) {
      const values = () =>
        rows.slice(r - 1, r - 1 + n).map((v) => v.slice(c - 1, c - 1 + w));
      return {
        getValues: values,
        getDisplayValues: values,
        getDisplayValue: () => rows[r - 1][c - 1],
        setNumberFormat() {},
        setValues(v) {
          assert.ok(locked);
          if (flags.writeError) throw Error("private row detail");
          rows[r - 1] = Array.from(v[0]);
        },
        setValue(v) {
          assert.ok(locked);
          if (flags.sentWriteError && v === "Sent") throw Error("private");
          rows[r - 1][c - 1] = v;
        },
      };
    },
  };
  const props = {
    getProperty: (k) => properties.get(k) ?? null,
    setProperty(k, v) {
      assert.ok(locked);
      if (flags.storageError) throw Error("private property");
      properties.set(k, v);
    },
  };
  function InputError_(code) {
    this.code = code;
  }
  const ctx = vm.createContext({
    CONFIG: {
      ordersSheet: "Orders",
      maxRequestChars: 16000,
      timezone: "America/Vancouver",
    },
    HEADERS: headers,
    InputError_,
    json_: (v) => JSON.parse(JSON.stringify(v)),
    safeCell_: (v) => v ?? "",
    requiredText_: (v) => v,
    normalizeOrder_: (raw) => ({
      orderId: "ORD-" + raw.requestId,
      pickupDate: "2099-01-01",
      phone: "604-555-0100",
      name: "private name",
      email: "sensitive@example.invalid",
      ...raw,
    }),
    Utilities: { formatDate: () => "2026-11-15" },
    PropertiesService: { getScriptProperties: () => props },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ({ getSheetByName: () => sheet }),
      flush() {},
    },
    LockService: { getScriptLock: () => lock },
    MailApp: {
      getRemainingDailyQuota: () => flags.quota,
      sendEmail(o) {
        assert.equal(rows.at(-1)[15], "Sending");
        mail.push(o);
        if (flags.lostMailAck) throw Error("private email");
      },
    },
    console: {
      log: (...args) => logs.push(args),
      error: (...args) => logs.push(args),
    },
  });
  vm.runInContext(source, ctx);
  return {
    rows,
    flags,
    properties,
    mail,
    logs,
    ctx,
    post: (requestId, extra = {}) =>
      ctx.doPost({
        postData: { contents: JSON.stringify({ requestId, ...extra }) },
      }),
  };
}
test("rolling cap is enforced before append or mail; duplicates replay even at capacity", () => {
  const h = harness();
  for (let i = 0; i < 20; i++) assert.equal(h.post(String(i)).duplicate, false);
  assert.deepEqual(h.post("over"), { ok: false, error: "RATE_LIMITED" });
  assert.deepEqual(h.post("0"), {
    ok: true,
    orderId: "ORD-0",
    duplicate: true,
  });
  assert.equal(h.rows.length, 21);
  assert.equal(h.mail.length, 20);
  assert.equal(h.properties.size, 2);
  const cutoff = Date.now() - 600001;
  h.properties.set(
    "INTAKE_RECENT_V1",
    JSON.stringify([cutoff, ...Array(19).fill(Date.now())]),
  );
  assert.equal(h.post("fresh").duplicate, false);
  assert.equal(h.post("again").error, "RATE_LIMITED");
});
test("storage, lock, write and malformed limiter failures return sanitized errors", () => {
  for (const fault of ["storageError", "busy", "writeError", "corrupt"]) {
    const h = harness();
    if (fault === "corrupt") h.properties.set("INTAKE_RECENT_V1", "not-json");
    else h.flags[fault] = true;
    assert.deepEqual(h.post("1"), { ok: false, error: "TEMPORARY_ERROR" });
    assert.equal(h.rows.length, 1);
    assert.equal(h.mail.length, 0);
    assert.deepEqual(h.logs, []);
  }
});
test("oversize, invalid JSON, phone and honeypot stop before quota or writes", () => {
  const h = harness();
  assert.equal(h.post("1", { website: "bot" }).ok, true);
  assert.equal(h.post("1", { phone: "-------" }).error, "INVALID_PHONE");
  for (const [body, code] of [
    ["{", "INVALID_JSON"],
    ["[]", "INVALID_REQUEST"],
    ["x".repeat(16001), "INVALID_REQUEST"],
  ])
    assert.equal(h.ctx.doPost({ postData: { contents: body } }).error, code);
  assert.equal(h.rows.length, 1);
  assert.equal(h.properties.size, 1);
  assert.equal(h.mail.length, 0);
});
test("past pickup date permits saved receipt replay only; invalid calendar dates fail", () => {
  const h = harness();
  h.post("1");
  assert.equal(h.post("1", { pickupDate: "2026-01-01" }).duplicate, true);
  assert.equal(
    h.post("new", { pickupDate: "2026-01-01" }).error,
    "INVALID_PICKUP_DATE",
  );
  assert.throws(() => h.ctx.validDate_("2026-02-30"));
  assert.equal(h.ctx.validDate_("2026-01-01"), "2026-01-01");
});
test("quota failure is recoverable by staff timer; public duplicate never retries mail", () => {
  const h = harness();
  h.flags.quota = 0;
  assert.equal(h.post("1").ok, true);
  assert.equal(h.rows[1][15], "Failed");
  h.flags.quota = 10;
  h.post("1");
  assert.equal(h.mail.length, 0);
  h.ctx.sendNotificationForId_("ORD-1");
  h.ctx.sendNotificationForId_("ORD-1");
  assert.equal(h.mail.length, 1);
  assert.equal(h.rows[1][15], "Sent");
});
test("ambiguous send or failed Sent write requires review and suppresses retries", () => {
  for (const fault of ["lostMailAck", "sentWriteError"]) {
    const h = harness();
    h.flags[fault] = true;
    assert.equal(h.post("1").ok, true);
    assert.equal(h.rows[1][15], "Review required");
    h.post("1");
    h.ctx.sendNotificationForId_("ORD-1");
    assert.equal(h.mail.length, 1);
  }
});
test("missing owner leaves Pending; replay and notification retry cannot send email", () => {
  const h = harness();
  h.properties.delete("OWNER_EMAIL");
  h.post("1");
  h.post("1");
  h.ctx.sendNotificationForId_("ORD-1");
  assert.equal(h.mail.length, 0);
  assert.equal(h.rows[1][15], "Pending");
  assert.equal(h.rows[1].length, 28);
  assert.equal(h.rows[1][12], "New");
});
test("consolidated Code.gs contains the tested intake functions without duplicate declarations", () => {
  const fullSource = readFileSync(
    new URL("../apps-script/Code.gs", import.meta.url),
    "utf8",
  );
  const full = vm.createContext({});
  const patch = vm.createContext({});
  vm.runInContext(fullSource, full);
  vm.runInContext(source, patch);
  const names = [...fullSource.matchAll(/^function (\w+)/gm)].map((m) => m[1]);
  assert.equal(names.length, new Set(names).size);
  for (const name of [
    "doPost",
    "validDate_",
    "intakeSheet_",
    "reserveIntakeSlot_",
    "saveInquiry_",
    "sendNotificationForId_",
  ]) {
    assert.equal(full[name].toString(), patch[name].toString(), name);
  }
  assert.equal(vm.runInContext("HEADERS.length", full), 28);
  assert.equal(vm.runInContext("INTAKE_LIMIT.count", full), 20);
});
