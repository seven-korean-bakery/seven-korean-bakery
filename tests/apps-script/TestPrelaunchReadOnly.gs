// TEST editor only. No writes, locks, notifications, or application helper calls.
function diagnosePrelaunchInquiryReadOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss || ss.getId() !== "1Nx2DSXhj96ohgG2NzCaOdU443SEuyZkvmV58s1uppP4") {
    console.log(
      JSON.stringify({ binding: "WRONG_SPREADSHEET", stopped: true }),
    );
    return;
  }
  const orderId = "ORD-4b953e12-baf5-465b-98a4-015ecf752efe";
  const sheet = ss.getSheetByName("Orders");
  if (!sheet) {
    console.log(JSON.stringify({ ordersSheet: "MISSING" }));
    return;
  }
  const count = Math.max(0, sheet.getLastRow() - 1);
  const ids = count ? sheet.getRange(2, 1, count, 1).getDisplayValues() : [];
  const matches = ids.flatMap((v, i) => (v[0] === orderId ? [i + 2] : []));
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("INTAKE_RECENT_V1");
  let rate;
  try {
    const times = raw === null ? [] : JSON.parse(raw);
    if (
      !Array.isArray(times) ||
      !times.every((t) => Number.isSafeInteger(t) && t >= 0)
    )
      throw Error();
    rate = {
      present: raw !== null,
      storedCount: times.length,
      latestReservedAtUTC: times.length
        ? new Date(Math.max(...times)).toISOString()
        : null,
    };
  } catch (_) {
    rate = { invalid: true };
  }
  const report = {
    binding: "TEST_MATCH",
    orderId,
    exactMatches: matches.length,
    dataRows: count,
    ownerEmailAbsentOrEmpty: !(props.getProperty("OWNER_EMAIL") || "").trim(),
    installedTriggerCount: ScriptApp.getProjectTriggers().length,
    rate,
  };
  if (matches.length === 1) {
    const row = matches[0];
    report.submittedAtVancouver = sheet.getRange(row, 2).getDisplayValue();
    report.orderStatus = sheet.getRange(row, 13).getDisplayValue();
    report.notificationStatus = sheet.getRange(row, 16).getDisplayValue();
    report.readyMarkersEmpty = sheet
      .getRange(row, 26, 1, 2)
      .getDisplayValues()[0]
      .every((v) => v === "");
  }
  console.log(JSON.stringify(report));
  return report;
}
