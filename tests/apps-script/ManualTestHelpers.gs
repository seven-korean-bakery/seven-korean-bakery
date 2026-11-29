// TEST project only. Never install in production.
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
