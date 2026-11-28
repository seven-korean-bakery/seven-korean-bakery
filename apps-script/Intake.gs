// Replaces doPost, validDate_, saveInquiry_ and sendNotificationForId_ in the reviewed A–AB
// script. See docs/order-launch.md before installing. Uses existing Code.gs helpers.
const INTAKE_LIMIT = Object.freeze({ count: 20, milliseconds: 10 * 60 * 1000 });
const INTAKE_RATE_KEY = "INTAKE_RECENT_V1";

function doPost(e) {
  try {
    const body = e && e.postData && e.postData.contents;
    if (typeof body !== "string" || body.length > CONFIG.maxRequestChars) {
      throw new InputError_("INVALID_REQUEST");
    }
    let raw;
    try {
      raw = JSON.parse(body);
    } catch (_) {
      throw new InputError_("INVALID_JSON");
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new InputError_("INVALID_REQUEST");
    }
    if (typeof raw.website === "string" && raw.website.trim())
      return json_({ ok: true });
    const order = normalizeOrder_(raw);
    if (!/^\d{7,15}$/.test(order.phone.replace(/\D/g, "")))
      throw new InputError_("INVALID_PHONE");
    const saved = saveInquiry_(order);
    if (!saved.duplicate) {
      try {
        sendNotificationForId_(saved.orderId);
      } catch (_) {
        /* A saved inquiry retains its receipt. Staff review column P. */
      }
    }
    return json_({
      ok: true,
      orderId: saved.orderId,
      duplicate: saved.duplicate,
    });
  } catch (err) {
    return json_({
      ok: false,
      error: err instanceof InputError_ ? err.code : "TEMPORARY_ERROR",
    });
  }
}

// Caller holds the script lock. Persist the reservation before the sheet write.
// Even a failed write can consume a slot for ten minutes.
function reserveIntakeSlot_(props, now) {
  const stored = props.getProperty(INTAKE_RATE_KEY);
  const times = stored === null ? [] : JSON.parse(stored);
  if (
    !Array.isArray(times) ||
    times.some((t) => !Number.isSafeInteger(t) || t < 0)
  ) {
    throw new Error("INVALID_RATE_STATE");
  }
  const recent = times.filter((t) => t > now - INTAKE_LIMIT.milliseconds);
  if (recent.length >= INTAKE_LIMIT.count)
    throw new InputError_("RATE_LIMITED");
  recent.push(now);
  props.setProperty(INTAKE_RATE_KEY, JSON.stringify(recent));
}

// Date shape is checked for every request. Only a new order must still be current.
function validDate_(value) {
  const date = requiredText_(value, "PICKUP_DATE", 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new InputError_("INVALID_PICKUP_DATE");
  const parsed = new Date(date + "T12:00:00Z");
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new InputError_("INVALID_PICKUP_DATE");
  }
  return date;
}

// Public intake requires the existing, correctly configured Orders sheet.
// Header repair and status validation belong to the existing manual setup.
function intakeSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(
    CONFIG.ordersSheet,
  );
  if (
    !sheet ||
    sheet.getMaxColumns() < HEADERS.length ||
    sheet
      .getRange(1, 1, 1, HEADERS.length)
      .getValues()[0]
      .some((h, i) => h !== HEADERS[i])
  ) {
    throw new Error("ORDERS_HEADERS_MISMATCH");
  }
  return sheet;
}

function saveInquiry_(order) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error("BUSY");
  try {
    const sheet = intakeSheet_();
    const last = sheet.getLastRow();
    if (last > 1) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
      if (ids.some((row) => row[0] === order.orderId)) {
        return { orderId: order.orderId, duplicate: true };
      }
    }
    if (
      order.pickupDate <
      Utilities.formatDate(new Date(), CONFIG.timezone, "yyyy-MM-dd")
    ) {
      throw new InputError_("INVALID_PICKUP_DATE");
    }
    reserveIntakeSlot_(PropertiesService.getScriptProperties(), Date.now());
    const row = [
      order.orderId,
      Utilities.formatDate(new Date(), CONFIG.timezone, "yyyy-MM-dd HH:mm:ss"),
      safeCell_(order.name),
      safeCell_(order.phone),
      safeCell_(order.email),
      safeCell_(order.product),
      order.quantity,
      safeCell_(order.pickupDate),
      safeCell_(order.pickupTime),
      safeCell_(order.occasion),
      safeCell_(order.requests),
      order.language,
      "New",
      "",
      "",
      "Pending",
      order.purpose,
      order.countUnit,
      order.budget,
      order.printing,
      safeCell_(order.printedMessage),
      order.allergyStatus,
      safeCell_(order.allergyDetails),
      2,
      order.contactMethod,
      "",
      "",
      safeCell_(order.pickupLocation),
    ];
    const next = last + 1;
    if (next > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
    [
      1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27,
      28,
    ].forEach((col) => sheet.getRange(next, col).setNumberFormat("@"));
    sheet.getRange(next, 1, 1, HEADERS.length).setValues([row]);
    SpreadsheetApp.flush();
    return { orderId: order.orderId, duplicate: false };
  } finally {
    lock.releaseLock();
  }
}

function sendNotificationForId_(orderId) {
  const owner =
    PropertiesService.getScriptProperties().getProperty("OWNER_EMAIL");
  if (!owner || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    const sheet = intakeSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return;
    const i = sheet
      .getRange(2, 1, last - 1, 1)
      .getDisplayValues()
      .findIndex((v) => v[0] === orderId);
    if (i < 0) return;
    const row = i + 2;
    const status = sheet.getRange(row, 16);
    if (!["Pending", "Failed"].includes(status.getDisplayValue())) return;
    if (MailApp.getRemainingDailyQuota() < 1) {
      status.setValue("Failed"); // No send attempted. Time-driven retry is safe.
      return;
    }
    const v = sheet.getRange(row, 1, 1, HEADERS.length).getDisplayValues()[0];
    const options = {
      to: owner,
      name: "7 Korean Bakery Orders",
      subject: "[New order request] " + orderId + " - " + v[16],
      body:
        HEADERS.map((label, j) => label + ": " + (v[j] || "(blank)")).join(
          "\n",
        ) +
        "\n\nThis is an inquiry, NOT a confirmed order. Confirm details and allergies with the customer.",
    };
    if (v[4] && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v[4])) options.replyTo = v[4];
    status.setValue("Sending");
    SpreadsheetApp.flush();
    try {
      MailApp.sendEmail(options);
      status.setValue("Sent");
      SpreadsheetApp.flush();
    } catch (_) {
      status.setValue("Review required");
    }
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}
