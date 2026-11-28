import {
  parseInquiry,
  type InquiryValues,
  type InquiryErrors,
  type InquiryData,
} from "./order-inquiry.ts";

type CommonPayload = {
  requestId: string;
  orderPurpose: InquiryData["purpose"];
  customerName: string;
  phone: string;
  email: string;
  language: "ko" | "en";
  pickupDate: string;
  pickupTime: string;
  requests: string;
  allergy: InquiryData["allergy"];
  website: string;
};
export type AppsScriptPayload = CommonPayload &
  (
    | {
        orderPurpose: "event";
        event: {
          type: "baekil" | "dol" | "birthday" | "corporate" | "other";
          description?: string;
          count: number;
          countUnit: "guests" | "items";
          products: string;
        };
      }
    | { orderPurpose: "everyday"; everyday: { details: string } }
    | {
        orderPurpose: "favors";
        favors: {
          quantity: number;
          budget: "8-10" | "10-15" | "15-20" | "20+" | "consultation";
          printing:
            { choice: "no" | "unsure" } | { choice: "yes"; message: string };
        };
      }
  );

// Limits from the supplied normalizeOrder_ contract. Existing UI restrictions
// may be stricter (e.g. printed message length and HH:mm pickup time).
export function prepareAppsScriptOrder(
  values: InquiryValues,
  language: "ko" | "en",
  today: string,
  uuid: () => string = () => crypto.randomUUID(),
  website = "",
):
  | { success: false; errors: InquiryErrors }
  | { success: true; payload: AppsScriptPayload } {
  if (language !== "ko" && language !== "en")
    throw new Error("INVALID_LANGUAGE");
  const parsed = parseInquiry(values, today);
  if (!parsed.success) return parsed;
  const data = parsed.data;
  const errors: InquiryErrors = {};
  if (data.name.length > 100) errors.name = "lengthError";
  if (data.phone.length > 25) errors.phone = "lengthError";
  if (data.allergy.status !== "no" && data.allergy.details.length > 1000)
    errors.allergyDetails = "lengthError";
  if (data.purpose === "event") {
    if (data.event.type === "other" && data.event.description.length > 100)
      errors.eventOther = "lengthError";
    if (data.products.length > 200) errors.products = "lengthError";
    if (data.count > 100000) errors.eventCount = "quantityError";
  }
  if (data.purpose === "favors" && data.quantity > 100000)
    errors.quantity = "quantityError";
  if (Object.keys(errors).length) return { success: false, errors };
  const requestId = uuid().toLowerCase();
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
      requestId,
    )
  )
    throw new Error("INVALID_REQUEST_ID");
  const common = {
    requestId,
    customerName: data.name,
    phone: data.phone,
    email: data.email,
    language,
    pickupDate: data.date,
    pickupTime: data.time,
    requests: data.requests,
    allergy: data.allergy,
    website,
  };
  let payload: AppsScriptPayload;
  if (data.purpose === "event")
    payload = {
      ...common,
      orderPurpose: "event",
      event: {
        ...data.event,
        count: data.count,
        countUnit: data.countUnit,
        products: data.products,
      },
    };
  else if (data.purpose === "everyday")
    payload = {
      ...common,
      orderPurpose: "everyday",
      everyday: { details: data.details },
    };
  else
    payload = {
      ...common,
      orderPurpose: "favors",
      favors: {
        quantity: data.quantity,
        budget: data.budget,
        printing: data.printing,
      },
    };
  return { success: true, payload };
}

export type SubmissionResult =
  | {
      status: "received";
      orderId: string;
      duplicate: boolean;
      orderConfirmed: false;
    }
  | { status: "rejected"; code: string }
  | { status: "unknown" };

// Internal preparation only. Not imported by the form and not publicly enabled.
// The caller must retain this attempt on retries; never rebuild after uncertainty.
export function createAppsScriptAttempt(payload: AppsScriptPayload) {
  const body = JSON.stringify(payload);
  const expectedOrderId = `ORD-${payload.requestId}`;
  let pending: Promise<SubmissionResult> | undefined;
  let received: SubmissionResult | undefined;
  let firstEndpoint: string | undefined;
  return {
    requestId: payload.requestId,
    send(
      endpoint: string,
      fetcher: typeof fetch = fetch,
    ): Promise<SubmissionResult> {
      if (
        !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
          endpoint,
        )
      )
        return Promise.reject(new Error("INVALID_ENDPOINT"));
      if (firstEndpoint && firstEndpoint !== endpoint)
        return Promise.reject(new Error("ENDPOINT_CHANGED"));
      firstEndpoint = endpoint;
      if (received) return Promise.resolve(received);
      if (pending) return pending;
      pending = (async (): Promise<SubmissionResult> => {
        try {
          const response = await fetcher(endpoint, {
            method: "POST",
            mode: "cors",
            credentials: "omit",
            redirect: "follow",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body,
            signal: AbortSignal.timeout(30000),
          });
          if (
            !response.ok ||
            ["opaque", "opaqueredirect"].includes(response.type) ||
            !response.headers.get("content-type")?.includes("application/json")
          )
            return { status: "unknown" };
          const result: unknown = await response.json();
          if (!result || typeof result !== "object")
            return { status: "unknown" };
          const json = result as Record<string, unknown>;
          if (
            json.ok === true &&
            json.orderId === expectedOrderId &&
            typeof json.duplicate === "boolean"
          ) {
            received = {
              status: "received",
              orderId: expectedOrderId,
              duplicate: json.duplicate,
              orderConfirmed: false,
            };
            return received;
          }
          // TEMPORARY_ERROR may occur after a write; never call it a definite failure.
          if (
            json.ok === false &&
            typeof json.error === "string" &&
            (/^INVALID_[A-Z_]+$/.test(json.error) ||
              json.error === "RATE_LIMITED")
          )
            return { status: "rejected", code: json.error };
          return { status: "unknown" };
        } catch {
          return { status: "unknown" };
        }
      })().finally(() => {
        pending = undefined;
      });
      return pending;
    },
  };
}
