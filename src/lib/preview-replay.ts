import { emptyInquiry } from "./order-inquiry.ts";
import {
  createAppsScriptAttempt,
  prepareAppsScriptOrder,
  type AppsScriptPayload,
} from "./apps-script-order.ts";

export function replayFixture(locale: "en" | "ko") {
  const en = locale === "en";
  const requestId = en
    ? "c8261f23-1a88-4cc6-8317-856d4b9eb49b"
    : "66635359-670a-446e-aff1-ce3013e9c5b7";
  const purpose = en ? "event" : "everyday";
  const values = {
    ...emptyInquiry(),
    purpose,
    name: "SYNTHETIC TEST " + purpose,
    phone: "604-555-0100",
    date: "2027-01-15",
    requests: "TEST ONLY. Do not fulfill or contact.",
    allergies: "no",
    ...(en
      ? {
          eventType: "birthday",
          eventCount: "12",
          eventCountUnit: "guests",
          products: "TEST rice cakes",
        }
      : { everydayDetails: "TEST ONLY 떡 두 팩" }),
  };
  return { requestId, values };
}

export function previewReplay(payload: AppsScriptPayload, locale: "en" | "ko") {
  const fixture = replayFixture(locale);
  const expected = prepareAppsScriptOrder(
    fixture.values,
    locale,
    "2027-01-15",
    () => fixture.requestId,
  );
  const attempt = createAppsScriptAttempt(payload);
  let discardFirst = true;
  return {
    async send() {
      if (
        !expected.success ||
        JSON.stringify(expected.payload) !== JSON.stringify(payload)
      )
        throw Error("Unexpected test fixture");
      if (
        !/^https:\/\/(?:[a-f0-9]{8}|feature-apps-script-integrat(?:ion)?)\.seven-korean-bakery\.pages\.dev$/.test(
          location.origin,
        )
      )
        throw Error("Unexpected preview origin");
      // Only the fingerprint is published. Supply the test URL in a private URL fragment.
      const endpoint =
        new URLSearchParams(location.hash.slice(1)).get("test") || "";
      const digest = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(endpoint),
          ),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      if (
        digest !==
        "fd430d6af3b2dc6248a5da294d473b572739f71e8e9e28e66248eec0c703791a"
      )
        throw Error("Unexpected test endpoint");
      return attempt.send(endpoint, async (input, options) => {
        const response = await fetch(input, options);
        const json = await response.clone().json();
        if (json.ok === true && json.duplicate !== true)
          throw Error("Expected a replay receipt");
        if (
          discardFirst &&
          json.ok === true &&
          json.orderId === "ORD-" + fixture.requestId
        ) {
          discardFirst = false;
          throw Error("Preview deliberately discarded first receipt");
        }
        return response;
      });
    },
  };
}
