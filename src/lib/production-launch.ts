// Build/server only: never import from a client component.
import { createHash } from "node:crypto";
export type ProductionLaunch = { endpoint: string; origin: string } | null;
export function resolveProductionLaunch(
  env: Record<string, string | undefined>,
): ProductionLaunch {
  if (
    env.CF_PAGES !== "1" ||
    env.CF_PAGES_BRANCH !== "main" ||
    env.ORDER_SUBMISSIONS_ENABLED !== "true"
  )
    return null;
  const endpoint = env.ORDER_APPS_SCRIPT_URL ?? "";
  const fingerprint = env.ORDER_APPS_SCRIPT_SHA256 ?? "";
  const origin = env.ORDER_PRODUCTION_ORIGIN ?? "";
  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
      endpoint,
    ) ||
    !/^[a-f0-9]{64}$/.test(fingerprint)
  )
    return null;
  const actual = createHash("sha256").update(endpoint).digest("hex");
  // The verified TEST writer must never become the production target.
  if (
    actual !== fingerprint ||
    actual ===
      "fd430d6af3b2dc6248a5da294d473b572739f71e8e9e28e66248eec0c703791a"
  )
    return null;
  try {
    const url = new URL(origin);
    if (
      url.origin !== origin ||
      url.protocol !== "https:" ||
      url.port ||
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      (url.hostname.endsWith(".pages.dev") &&
        url.hostname !== "seven-korean-bakery.pages.dev")
    )
      return null;
  } catch {
    return null;
  }
  return { endpoint, origin };
}
