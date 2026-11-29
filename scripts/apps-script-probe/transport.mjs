// Diagnostic only: readable JSON is evidence of transport, never order acceptance.
export function createProbe(
  endpoint,
  fixture,
  uuid = () => crypto.randomUUID(),
) {
  if (
    !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(
      endpoint,
    )
  )
    throw new Error("Use a deployed Apps Script /exec URL.");
  if (!fixture || typeof fixture !== "object" || Array.isArray(fixture))
    throw new Error("The safe test fixture must be a JSON object.");
  const requestId = uuid();
  const body = JSON.stringify({ ...fixture, requestId });
  let active;
  return {
    requestId,
    send(fetcher = fetch, contentType = "text/plain;charset=UTF-8") {
      if (active) return active;
      active = (async () => {
        const response = await fetcher(endpoint, {
          method: "POST",
          mode: "cors",
          credentials: "omit",
          redirect: "follow",
          headers: { "Content-Type": contentType },
          body,
          signal: AbortSignal.timeout(15000),
        });
        if (
          !response.ok ||
          ["opaque", "opaqueredirect"].includes(response.type)
        )
          throw new Error(
            "No readable successful HTTP response. Outcome unknown.",
          );
        if (!response.headers.get("content-type")?.includes("application/json"))
          throw new Error(
            "Response is not JSON (possibly a sign-in or error page). Outcome unknown.",
          );
        const json = await response.json();
        if (!json || typeof json !== "object" || Array.isArray(json))
          throw new Error("Expected a JSON object. Outcome unknown.");
        return {
          transport: "readable-json",
          status: response.status,
          redirected: response.redirected,
          finalOrigin: new URL(response.url || endpoint).origin,
          keys: Object.keys(json),
          applicationOk: typeof json.ok === "boolean" ? json.ok : null,
          applicationError:
            typeof json.error === "string" &&
            /^(INVALID_[A-Z_]+|RATE_LIMITED|TEMPORARY_ERROR)$/.test(json.error)
              ? json.error
              : null,
          orderAccepted: "UNVERIFIED",
        };
      })().finally(() => {
        active = undefined;
      });
      return active;
    },
  };
}
