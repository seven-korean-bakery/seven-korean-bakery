// Temporary TEST editor diagnostic. Does not invoke application helpers.
function diagnoseTestIntakeReadOnly() {
  const expectedSpreadsheet = "1Nx2DSXhj96ohgG2NzCaOdU443SEuyZkvmV58s1uppP4";
  const eventId = "ORD-c8261f23-1a88-4cc6-8317-856d4b9eb49b";
  const expected = [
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
  const report = { context: "editor HEAD, not deployed version" };
  function check(name, action) {
    try {
      report[name] = action();
    } catch (_) {
      report[name] = "CHECK_FAILED";
    }
  }
  let spreadsheet;
  check("binding", function () {
    spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) return "NO_ACTIVE_SPREADSHEET";
    return spreadsheet.getId() === expectedSpreadsheet
      ? "TEST_MATCH"
      : "WRONG_SPREADSHEET";
  });
  if (report.binding !== "TEST_MATCH") {
    console.log(JSON.stringify(report));
    return report;
  }
  check("config", function () {
    return {
      ordersSheetMatches:
        typeof CONFIG !== "undefined" && CONFIG.ordersSheet === "Orders",
      timezoneMatches:
        typeof CONFIG !== "undefined" &&
        CONFIG.timezone === "America/Vancouver",
      bodyLimitMatches:
        typeof CONFIG !== "undefined" && CONFIG.maxRequestChars === 16000,
      headersConstantMatches:
        typeof HEADERS !== "undefined" &&
        JSON.stringify(HEADERS) === JSON.stringify(expected),
      limiterMatches:
        typeof INTAKE_LIMIT !== "undefined" &&
        INTAKE_LIMIT.count === 20 &&
        INTAKE_LIMIT.milliseconds === 600000,
      limiterKeyMatches:
        typeof INTAKE_RATE_KEY !== "undefined" &&
        INTAKE_RATE_KEY === "INTAKE_RECENT_V1",
    };
  });
  check("helpers", function () {
    const names = [
      "doPost",
      "json_",
      "InputError_",
      "normalizeOrder_",
      "requiredText_",
      "optionalText_",
      "enum_",
      "positiveInt_",
      "validDate_",
      "safeCell_",
      "intakeSheet_",
      "saveInquiry_",
      "reserveIntakeSlot_",
      "sendNotificationForId_",
      "readyMailText_",
      "handleReadyAtRow_",
      "onReadyStatusEdit",
      "retryPendingNotifications",
      "retryReadyNotifications",
    ];
    const result = {};
    // Fixed names only. Reads existence, never invokes application functions.
    names.forEach(function (name) {
      result[name] = eval("typeof " + name) === "function";
    });
    return result;
  });
  let sheet;
  check("ordersSheet", function () {
    sheet = spreadsheet.getSheetByName("Orders");
    return sheet ? "FOUND" : "MISSING";
  });
  if (sheet) {
    check("headers", function () {
      if (sheet.getMaxColumns() < 28) return "FEWER_THAN_28_COLUMNS";
      const actual = sheet.getRange(1, 1, 1, 28).getValues()[0];
      return {
        exactMatch: expected.every(function (h, i) {
          return actual[i] === h;
        }),
        mismatches: expected.flatMap(function (h, i) {
          return actual[i] === h ? [] : [{ column: i + 1, expected: h }];
        }),
      };
    });
    check("eventLookup", function () {
      const last = sheet.getLastRow();
      const ids =
        last > 1 ? sheet.getRange(2, 1, last - 1, 1).getDisplayValues() : [];
      return {
        exactMatches: ids.filter(function (row) {
          return row[0] === eventId;
        }).length,
        matchesAfterTrim: ids.filter(function (row) {
          return String(row[0]).trim() === eventId;
        }).length,
      };
    });
  }
  check("properties", function () {
    const props = PropertiesService.getScriptProperties();
    const owner = props.getProperty("OWNER_EMAIL");
    const value = props.getProperty("INTAKE_RECENT_V1");
    let rateState = "ABSENT_VALID";
    if (value !== null) {
      try {
        const times = JSON.parse(value);
        rateState =
          Array.isArray(times) &&
          times.every(function (t) {
            return Number.isSafeInteger(t) && t >= 0;
          })
            ? "VALID_ARRAY"
            : "INVALID";
      } catch (_) {
        rateState = "INVALID_JSON";
      }
    }
    return {
      readable: true,
      ownerEmailAbsentOrEmpty: !owner,
      rateState: rateState,
    };
  });
  check("lockService", function () {
    // Obtains a lock object only. Does not acquire, release or wait for a lock.
    return typeof LockService.getScriptLock().tryLock === "function"
      ? "AVAILABLE"
      : "UNAVAILABLE";
  });
  console.log(JSON.stringify(report));
  return report;
}
