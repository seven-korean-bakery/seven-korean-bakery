import { createAppsScriptAttempt } from "./apps-script-order.ts";
import { createInquirySubmission } from "./inquiry-submission.ts";
import type { ProductionLaunch } from "./production-launch.ts";
// Config comes only from the build-time gate, never query strings/localStorage.
export function createProductionSubmission(
  config: ProductionLaunch,
  getOrigin = () => location.origin,
  fetcher: typeof fetch = fetch,
  uuid = () => crypto.randomUUID(),
) {
  if (!config) return null;
  const { endpoint, origin } = config;
  return createInquirySubmission((payload) => {
    const attempt = createAppsScriptAttempt(payload);
    return {
      async send() {
        if (getOrigin() !== origin) throw Error("PRODUCTION_ORIGIN_MISMATCH");
        return attempt.send(endpoint, fetcher);
      },
    };
  }, uuid);
}
