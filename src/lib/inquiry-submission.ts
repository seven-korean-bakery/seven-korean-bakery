import {
  prepareAppsScriptOrder,
  type AppsScriptPayload,
  type SubmissionResult,
} from "./apps-script-order.ts";
import type { InquiryValues, InquiryErrors } from "./order-inquiry.ts";
export type InquirySubmissionState =
  | { status: "idle" }
  | { status: "validation"; errors: InquiryErrors }
  | { status: "pending" }
  | SubmissionResult;
export type AttemptFactory = (payload: AppsScriptPayload) => {
  send(): Promise<SubmissionResult>;
};

// One mounted form owns one session. Unknown outcomes cannot be reset by edits.
export function createInquirySubmission(
  factory: AttemptFactory,
  uuid = () => crypto.randomUUID(),
) {
  let state: InquirySubmissionState = { status: "idle" };
  let attempt: ReturnType<AttemptFactory> | undefined;
  let pending: Promise<InquirySubmissionState> | undefined;
  let uncertain = false;
  const send = (): Promise<InquirySubmissionState> => {
    if (pending) return pending;
    if (!attempt || state.status === "received") return Promise.resolve(state);
    state = { status: "pending" };
    pending = Promise.resolve()
      .then(() => attempt!.send())
      .then(
        (result) => {
          if (result.status === "unknown") uncertain = true;
          state =
            uncertain && result.status === "rejected"
              ? { status: "unknown" }
              : result;
          return state;
        },
        () => {
          uncertain = true;
          state = { status: "unknown" };
          return state;
        },
      )
      .finally(() => {
        pending = undefined;
      });
    return pending;
  };
  return {
    getState: () => state,
    edit() {
      if (["pending", "unknown", "received"].includes(state.status))
        return false;
      attempt = undefined;
      state = { status: "idle" };
      return true;
    },
    submit(
      values: InquiryValues,
      language: "ko" | "en",
      today: string,
      website = "",
    ) {
      if (pending) return pending;
      if (state.status === "received" || state.status === "unknown")
        return Promise.resolve(state);
      if (!attempt) {
        const result = prepareAppsScriptOrder(
          values,
          language,
          today,
          uuid,
          website,
        );
        if (!result.success) {
          state = { status: "validation", errors: result.errors };
          return Promise.resolve(state);
        }
        attempt = factory(result.payload);
      }
      return send();
    },
    retry() {
      return state.status === "unknown" ||
        state.status === "rejected" ||
        state.status === "pending"
        ? send()
        : Promise.resolve(state);
    },
  };
}
