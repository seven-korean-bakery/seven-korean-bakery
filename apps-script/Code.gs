/**
 * 7 Korean Bakery — complete A–AB application with reviewed intake patch.
 * Install as the ONLY application .gs file in the TEST project.
 * Remove old Intake.gs / duplicate application functions after backing them up
 * outside the project. TestDiagnostics.gs may remain as a separate file.
 * Save and run the read-only diagnostic before publishing a new TEST version.
 * OWNER_EMAIL stays absent in TEST. No triggers are installed by saving this file.
 */
const CONFIG = Object.freeze({
  ordersSheet: "Orders",
  timezone: "America/Vancouver",
  maxRequestChars: 16000,
  retryBatchSize: 15,
});
const HEADERS = [
  "Order ID",
  "Submitted At",
  "Customer Name",
  "Phone Number",
  "Email",
  "Product / Order Type",
  "Quantity",
  "Pickup Date",
  "Pickup Time",
  "Occasion",
  "Special Requests",
  "Language",
  "Order Status",
  "Last Contacted At",
  "Staff Notes",
  "Notification Status",
  "Order Purpose",
  "Count Unit",
  "Budget Per Item (CAD)",
  "Lid Printing",
  "Printed Message",
  "Allergy Status",
  "Allergy Details",
  "Schema Version",
  "Contact Method",
  "Ready Email Sent",
  "Ready Notification Status",
  "Pickup Location",
];
const ALLOWED = Object.freeze({
  purpose: ["event", "everyday", "favors"],
  eventType: ["baekil", "dol", "birthday", "corporate", "other"],
  countUnit: ["guests", "items"],
  budget: ["8-10", "10-15", "15-20", "20+", "consultation"],
  printing: ["yes", "no", "unsure"],
  allergy: ["no", "yes", "unsure"],
  language: ["ko", "en", "either"],
  contactMethod: ["phone", "text", "email", "kakaotalk"],
});
const ORDER_STATUSES = [
  "New",
  "Contact Attempted",
  "Contacted",
  "Confirmed",
  "Ready",
  "Completed",
  "Cancelled",
];
function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
function InputError_(code) {
  this.code = code;
}
function requiredText_(value, name, max) {
  if (typeof value !== "string") throw new InputError_("INVALID_" + name);
  const text = value.trim();
  if (!text || text.length > max) throw new InputError_("INVALID_" + name);
  return text;
}
function optionalText_(value, name, max) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") throw new InputError_("INVALID_" + name);
  const text = value.trim();
  if (text.length > max) throw new InputError_("INVALID_" + name);
  return text;
}
function enum_(value, name, allowed) {
  if (typeof value !== "string" || !allowed.includes(value))
    throw new InputError_("INVALID_" + name);
  return value;
}
function positiveInt_(value, name) {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    value === "" ||
    !/^\d+$/.test(String(value))
  ) {
    throw new InputError_("INVALID_" + name);
  }
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1 || n > 100000)
    throw new InputError_("INVALID_" + name);
  return n;
}
function normalizeOrder_(raw) {
  const requestId = requiredText_(
    raw.requestId,
    "REQUEST_ID",
    36,
  ).toLowerCase();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      requestId,
    )
  ) {
    throw new InputError_("INVALID_REQUEST_ID");
  }
  const purpose = enum_(raw.orderPurpose, "ORDER_PURPOSE", ALLOWED.purpose);
  const name = requiredText_(raw.customerName, "CUSTOMER_NAME", 100);
  const phone = requiredText_(raw.phone, "PHONE", 25);
  if (!/^[+()\d\s.-]{7,25}$/.test(phone))
    throw new InputError_("INVALID_PHONE");
  const email = optionalText_(raw.email, "EMAIL", 254);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new InputError_("INVALID_EMAIL");
  const pickupDate = validDate_(raw.pickupDate);
  const pickupTime = optionalText_(raw.pickupTime, "PICKUP_TIME", 50);
  const requests = optionalText_(raw.requests, "REQUESTS", 2000);
  const language = enum_(raw.language, "LANGUAGE", ALLOWED.language);
  const contactMethod =
    raw.contactMethod == null || raw.contactMethod === ""
      ? ""
      : enum_(raw.contactMethod, "CONTACT_METHOD", ALLOWED.contactMethod);
  if (contactMethod === "email" && !email)
    throw new InputError_("EMAIL_REQUIRED_FOR_CONTACT");
  const pickupLocation = optionalText_(
    raw.pickupLocation,
    "PICKUP_LOCATION",
    200,
  );
  const allergy = raw.allergy;
  if (!allergy || typeof allergy !== "object" || Array.isArray(allergy))
    throw new InputError_("INVALID_ALLERGY");
  const allergyStatus = enum_(
    allergy.status,
    "ALLERGY_STATUS",
    ALLOWED.allergy,
  );
  const allergyDetails =
    allergyStatus === "no"
      ? ""
      : requiredText_(allergy.details, "ALLERGY_DETAILS", 1000);
  let product = "",
    quantity = "",
    occasion = "",
    countUnit = "";
  let budget = "",
    printing = "",
    printedMessage = "";
  if (purpose === "event") {
    const ev = raw.event;
    if (!ev || typeof ev !== "object" || Array.isArray(ev))
      throw new InputError_("INVALID_EVENT");
    const type = enum_(ev.type, "EVENT_TYPE", ALLOWED.eventType);
    occasion =
      type === "other"
        ? "Other: " + requiredText_(ev.description, "EVENT_DESCRIPTION", 100)
        : type;
    quantity = positiveInt_(ev.count, "EVENT_COUNT");
    countUnit = enum_(ev.countUnit, "COUNT_UNIT", ALLOWED.countUnit);
    product = optionalText_(ev.products, "PREFERRED_PRODUCTS", 200);
  } else if (purpose === "everyday") {
    product = requiredText_(
      raw.everyday && raw.everyday.details,
      "EVERYDAY_DETAILS",
      2000,
    );
  } else {
    const favors = raw.favors;
    if (!favors || typeof favors !== "object" || Array.isArray(favors))
      throw new InputError_("INVALID_FAVORS");
    product = "Return Gifts / Favors";
    quantity = positiveInt_(favors.quantity, "FAVORS_QUANTITY");
    countUnit = "items";
    budget = enum_(favors.budget, "BUDGET", ALLOWED.budget);
    if (!favors.printing || typeof favors.printing !== "object")
      throw new InputError_("INVALID_PRINTING");
    printing = enum_(favors.printing.choice, "PRINTING", ALLOWED.printing);
    if (printing === "yes")
      printedMessage = requiredText_(
        favors.printing.message,
        "PRINTED_MESSAGE",
        300,
      );
  }
  return {
    orderId: "ORD-" + requestId,
    name,
    phone,
    email,
    product,
    quantity,
    pickupDate,
    pickupTime,
    occasion,
    requests,
    language,
    purpose,
    countUnit,
    budget,
    printing,
    printedMessage,
    allergyStatus,
    allergyDetails,
    contactMethod,
    pickupLocation,
  };
}
function safeCell_(value) {
  const text = String(value === null || value === undefined ? "" : value);
  return /^\s*[=+\-@]/.test(text) ? "'" + text : text;
}

// Existing manual setup and Ready workflow dependencies.
function ensureOrdersSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("BOUND_SPREADSHEET_REQUIRED");
  let sheet = ss.getSheetByName(CONFIG.ordersSheet);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.ordersSheet);
    if (sheet.getMaxColumns() < HEADERS.length)
      sheet.insertColumnsAfter(
        sheet.getMaxColumns(),
        HEADERS.length - sheet.getMaxColumns(),
      );
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
    setStatusValidation_(sheet);
    return sheet;
  }
  if (sheet.getMaxColumns() < HEADERS.length)
    sheet.insertColumnsAfter(
      sheet.getMaxColumns(),
      HEADERS.length - sheet.getMaxColumns(),
    );
  const actual = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  let populated = 0;
  while (populated < actual.length && actual[populated] !== "") populated++;
  if (![16, 24, HEADERS.length].includes(populated))
    throw new Error("ORDERS_HEADERS_MISMATCH");
  for (let i = 0; i < populated; i++)
    if (actual[i] !== HEADERS[i]) throw new Error("ORDERS_HEADERS_MISMATCH");
  for (let i = populated; i < actual.length; i++)
    if (actual[i] !== "") throw new Error("ORDERS_HEADERS_MISMATCH");
  if (populated < HEADERS.length)
    sheet
      .getRange(1, populated + 1, 1, HEADERS.length - populated)
      .setValues([HEADERS.slice(populated)]);
  return sheet;
}
function setStatusValidation_(sheet) {
  const validation = SpreadsheetApp.newDataValidation()
    .requireValueInList(ORDER_STATUSES, true)
    .setAllowInvalid(false)
    .build();
  sheet
    .getRange(2, 13, Math.max(1, sheet.getMaxRows() - 1), 1)
    .setDataValidation(validation);
}
// Explicit manual action: may create/extend headers and change validation.
function setupOrdersSheet() {
  const sheet = ensureOrdersSheet_();
  setStatusValidation_(sheet);
}
function retryPendingNotifications() {
  const sheet = ensureOrdersSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return;
  const data = sheet.getRange(2, 1, last - 1, 16).getDisplayValues();
  let count = 0;
  for (let i = 0; i < data.length && count < CONFIG.retryBatchSize; i++) {
    if (data[i][15] === "Pending" || data[i][15] === "Failed") {
      sendNotificationForId_(data[i][0]);
      count++;
    }
  }
}
function installNotificationRetryTrigger() {
  const exists = ScriptApp.getProjectTriggers().some(
    (t) => t.getHandlerFunction() === "retryPendingNotifications",
  );
  if (!exists)
    ScriptApp.newTrigger("retryPendingNotifications")
      .timeBased()
      .everyMinutes(10)
      .create();
}

// Existing Ready workflow. Z is sticky; uncertain mail requires staff review.
function readyMailText_(v) {
  const name = v[2],
    product = v[5],
    count = v[6],
    countUnit = v[17];
  const pickupDate = v[7],
    pickupLocation = v[27];
  const lang = ["ko", "en", "either"].includes(v[11]) ? v[11] : "either";
  const orderDetails = [
    product,
    count ? count + (countUnit ? " " + countUnit : "") : "",
  ]
    .filter(Boolean)
    .join(" / ");
  const ko = [
    name + "님, 안녕하세요. 주문하신 떡이 준비되었습니다.",
    orderDetails ? "주문 내용: " + orderDetails : "",
    pickupDate ? "수령일: " + pickupDate : "",
    pickupLocation ? "수령 장소: " + pickupLocation : "",
    "궁금하신 점은 이 메일에 답장해 주세요.",
    "감사합니다. 일곱시 떡집 드림",
  ]
    .filter(Boolean)
    .join("\n");
  const en = [
    "Hi " + name + ", your rice cake order is ready.",
    orderDetails ? "Order: " + orderDetails : "",
    pickupDate ? "Pickup date: " + pickupDate : "",
    pickupLocation ? "Pickup location: " + pickupLocation : "",
    "If you have any questions, just reply to this email.",
    "Thank you, 7 Korean Bakery",
  ]
    .filter(Boolean)
    .join("\n");
  return {
    subject:
      lang === "ko"
        ? "[일곱시 떡집] 주문하신 떡이 준비되었습니다"
        : lang === "en"
          ? "[7 Korean Bakery] Your order is ready"
          : "[일곱시 떡집 / 7 Korean Bakery] 주문하신 떡이 준비되었습니다 / Your order is ready",
    body: lang === "ko" ? ko : lang === "en" ? en : ko + "\n\n" + en,
  };
}
function handleReadyAtRow_(sheet, row) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    if (row < 2 || row > sheet.getLastRow()) return;
    const v = sheet.getRange(row, 1, 1, HEADERS.length).getDisplayValues()[0];
    if (v[12] !== "Ready" || v[25] !== "") return;
    const method = String(v[24] || "")
      .toLowerCase()
      .trim();
    const statusCell = sheet.getRange(row, 27),
      markerCell = sheet.getRange(row, 26);
    const currentState = String(v[26] || "");
    if (
      [
        "Sending",
        "Sent",
        "Review required",
        "Manual",
        "Missing email",
      ].includes(currentState)
    )
      return;
    if (method !== "email") {
      markerCell.setValue("Contact manually");
      statusCell.setValue("Manual");
      return;
    }
    const customerEmail = String(v[4] || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      statusCell.setValue("Missing email");
      return;
    }
    const owner = String(
      PropertiesService.getScriptProperties().getProperty("OWNER_EMAIL") || "",
    ).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner)) {
      statusCell.setValue("Failed");
      return;
    }
    if (MailApp.getRemainingDailyQuota() < 1) {
      statusCell.setValue("Failed");
      return;
    }
    statusCell.setValue("Sending");
    SpreadsheetApp.flush();
    const mail = readyMailText_(v);
    try {
      MailApp.sendEmail({
        to: customerEmail,
        replyTo: owner,
        subject: mail.subject,
        body: mail.body,
        name: "7 Korean Bakery",
      });
      markerCell.setValue(
        Utilities.formatDate(
          new Date(),
          CONFIG.timezone,
          "yyyy-MM-dd HH:mm:ss",
        ),
      );
      SpreadsheetApp.flush();
      statusCell.setValue("Sent");
    } catch (_) {
      statusCell.setValue("Review required");
    }
  } finally {
    lock.releaseLock();
  }
}
function onReadyStatusEdit(e) {
  if (!e || !e.range) return;
  const range = e.range;
  if (
    range.getNumRows() !== 1 ||
    range.getNumColumns() !== 1 ||
    range.getRow() < 2 ||
    range.getColumn() !== 13 ||
    range.getSheet().getName() !== CONFIG.ordersSheet
  )
    return;
  if (range.getDisplayValue() !== "Ready") return;
  const sheet = ensureOrdersSheet_();
  if (range.getSheet().getSheetId() !== sheet.getSheetId()) return;
  handleReadyAtRow_(sheet, range.getRow());
}
function installReadyNotificationTrigger() {
  setupOrdersSheet();
  const ss = SpreadsheetApp.getActiveSpreadsheet(),
    handler = "onReadyStatusEdit";
  const exists = ScriptApp.getProjectTriggers().some(
    (t) =>
      t.getHandlerFunction() === handler &&
      t.getEventType() === ScriptApp.EventType.ON_EDIT,
  );
  if (!exists)
    ScriptApp.newTrigger(handler).forSpreadsheet(ss).onEdit().create();
}
function retryReadyNotifications() {
  const sheet = ensureOrdersSheet_(),
    last = sheet.getLastRow();
  if (last < 2) return;
  const data = sheet.getRange(2, 13, last - 1, 15).getDisplayValues();
  let attempted = 0;
  for (let i = 0; i < data.length && attempted < CONFIG.retryBatchSize; i++) {
    const row = data[i],
      status = row[0],
      marker = row[13],
      readyState = row[14];
    if (
      status === "Ready" &&
      !marker &&
      (readyState === "Failed" || readyState === "")
    ) {
      handleReadyAtRow_(sheet, i + 2);
      attempted++;
    }
  }
}
function installReadyRetryTrigger() {
  const handler = "retryReadyNotifications";
  const exists = ScriptApp.getProjectTriggers().some(
    (t) => t.getHandlerFunction() === handler,
  );
  if (!exists)
    ScriptApp.newTrigger(handler).timeBased().everyMinutes(10).create();
}
function testReadyEmailPreview() {
  const sample = Array(HEADERS.length).fill("");
  sample[2] = "TEST CUSTOMER";
  sample[5] = "Songpyeon";
  sample[6] = "2";
  sample[7] = "2026-12-01";
  sample[11] = "either";
  sample[17] = "items";
  sample[27] = "Bakery pickup";
  const mail = readyMailText_(sample);
  if (!mail.subject || !mail.body.includes("TEST CUSTOMER"))
    throw new Error("PREVIEW_FAILED");
  console.log("READY_EMAIL_PREVIEW_OK");
}
// STAFF-ONLY recovery after checking sent mail. Never clears Z.
function requeueReadyEmailForSelectedRow() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(),
    sheet = ss.getActiveSheet(),
    range = sheet.getActiveRange();
  if (
    sheet.getName() !== CONFIG.ordersSheet ||
    !range ||
    range.getNumRows() !== 1 ||
    range.getRow() < 2
  )
    throw new Error("SELECT_ONE_ORDERS_ROW");
  const row = range.getRow();
  const status = String(sheet.getRange(row, 13).getDisplayValue());
  const marker = String(sheet.getRange(row, 26).getDisplayValue());
  const method = String(sheet.getRange(row, 25).getDisplayValue());
  const state = String(sheet.getRange(row, 27).getDisplayValue());
  if (
    status !== "Ready" ||
    marker ||
    method !== "email" ||
    !["Review required", "Missing email", "Sending"].includes(state)
  )
    throw new Error("NOT_ELIGIBLE_FOR_MANUAL_REQUEUE");
  sheet.getRange(row, 27).setValue("Failed");
}

// Explicit manual write test. Adds a row and can email OWNER_EMAIL.
// Do not run while diagnosing installation or checking read-only configuration.
function testDoPost() {
  const pickupDate = Utilities.formatDate(
    new Date(Date.now() + 2 * 86400000),
    CONFIG.timezone,
    "yyyy-MM-dd",
  );
  const sample = {
    requestId: Utilities.getUuid(),
    orderPurpose: "favors",
    customerName: "TEST CUSTOMER",
    phone: "604-555-0100",
    email: "",
    language: "ko",
    contactMethod: "",
    pickupDate,
    pickupTime: "11:00",
    requests: "TEST ONLY — not a real customer",
    allergy: { status: "no" },
    favors: {
      quantity: 10,
      budget: "8-10",
      printing: { choice: "yes", message: "감사합니다" },
    },
    website: "",
  };
  console.log(
    doPost({ postData: { contents: JSON.stringify(sample) } }).getContent(),
  );
}

// Complete intake implementation.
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
