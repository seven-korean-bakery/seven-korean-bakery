# Apps Script MVP integration — contract mapped, public submission disabled

Current status: the historical transport investigations below are retained for context. Subsequent TEST new-order, duplicate-retry and owner-run read-only diagnostic checks passed; see `prelaunch-verification.md` and `order-launch.md` for current launch gates. Production intake remains disabled.

Prepared from fetched origin/main 37e600d on feature/apps-script-integration in its own worktree. The Google Sheets integration branch and its uncommitted work are preserved. This proposal replaces the earlier direct Sheets Worker plan for the MVP. No new Sheets writer is added; the customer form remains disabled.

## Contract reviewed

Source: owner-supplied normalizeOrder_(), doPost(), saveInquiry_() and notification functions, reviewed 2026-11-14. No Apps Script source or deployment was changed. The typed adapter is src/lib/apps-script-order.ts; it is not connected to the customer form.

| Form field       | Actual Apps Script JSON destination | Validation notes                                                  |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------- |
| purpose          | orderPurpose                        | event/everyday/favors                                             |
| name             | customerName                        | trimmed, maximum 100                                              |
| phone            | phone                               | maximum 25; retain frontend digit-count validation                |
| email            | email                               | optional, maximum 254                                             |
| locale           | language                            | ko/en                                                             |
| date             | pickupDate                          | YYYY-MM-DD, not past in Vancouver                                 |
| time             | pickupTime                          | optional; frontend HH:mm is stricter than backend free text       |
| requests         | requests                            | optional, maximum 2000                                            |
| allergies        | allergy.status                      | no/yes/unsure                                                     |
| allergyDetails   | allergy.details                     | required yes/unsure, maximum 1000; omitted for no                 |
| eventType        | event.type                          | baekil/dol/birthday/corporate/other                               |
| eventOther       | event.description                   | only other, maximum 100                                           |
| eventCount       | event.count                         | number, 1–100000                                                  |
| eventCountUnit   | event.countUnit                     | guests/items                                                      |
| products         | event.products                      | optional, maximum 200                                             |
| everydayDetails  | everyday.details                    | required, maximum 2000                                            |
| quantity         | favors.quantity                     | number, 1–100000                                                  |
| budget           | favors.budget                       | 8-10/10-15/15-20/20+/consultation                                 |
| lidPrinting      | favors.printing.choice              | yes/no/unsure                                                     |
| printedMessage   | favors.printing.message             | only yes; retain stricter frontend 254 limit (backend allows 300) |
| derived currency | omitted                             | CAD implicit in schema; not consumed by backend                   |
| generated UUID   | requestId                           | UUID v4 generated after successful validation                     |
| honeypot         | website                             | adapter sends empty string; public anti-spam UI is not wired      |

Only the active purpose object is included. Optional empty contact/time strings are preserved. The adapter maps validated draft data explicitly rather than serializing InquiryData directly. Backend-specific limits are enforced during preparation; the disabled preview form itself is unchanged. No silent truncation.

createAppsScriptAttempt freezes serialized payload and ID, coalesces concurrent calls, preserves the same body on explicit retry, and caches verified receipts. It rejects changing the endpoint for an existing attempt. No automatic retries and no persistent personal data. This is an in-memory building block: page-reload recovery and handling edits after unknown outcomes must be designed before wiring UI.

Receipt requires ok === true, orderId === ORD-<this requestId>, and boolean duplicate. Honeypot {ok:true}, HTTP success alone, malformed responses, mismatched IDs, timeouts and TEMPORARY_ERROR never establish a receipt. Known INVALID_* and RATE_LIMITED responses are reported as rejections. Receipt never means order confirmed or email delivered.

## Backend review findings before launch

- ScriptLock spans lookup and row write/flush; deterministic order ID is stored in the order row itself. This supports concurrent same-ID retry deduplication without a separate cache marker. All writers must honor the same lock and rows must retain IDs.
- Same ID with changed payload returns duplicate success without comparing content. The client freezes payload, but server-side payload conflict detection is still recommended.
- Normalization happens before lookup; a retry after the pickup date passes is rejected even if already saved. Lookup/validation semantics or a safe status endpoint need review before promising long-lived recovery.
- Honeypot and 30-new-orders/10-minute global cap do not prevent targeted spam. The public endpoint is unauthenticated and cannot trust an exposed URL as a secret.
- RATE_<bucket> Script Properties are never deleted. Replace with a bounded current bucket/count or safely clean old buckets under lock to avoid eventual property quota exhaustion.
- Email delivery and recording Sent are not atomic. A mail send followed by a status-write failure/crash can produce another email on retry. Keep order acceptance independent of email; do not claim exactly-once notification.
- Notification retries require the installed trigger; a function definition does not prove installation. Confirm current trigger status manually (earlier project reportedly had none).
- ensureOrdersSheet_ can create/extend sheet structure. Before enabling intake, verify exact A–X layout and consider fail-closed production header checks rather than automatic structural repair.

## Local browser transport diagnostic

Outside public/ and src/: it is not part of the static export. No dependencies added.

```sh
cd /Users/minjungchoi/Documents/ChatGPT/7KoreanBakery/repository/.worktrees/apps-script-integration
node scripts/apps-script-probe/serve.mjs
```

Open http://127.0.0.1:4178 manually in Safari. Enter only the approved safe deployment and fixture. The checkbox is an operator acknowledgement, not a backend safety mechanism. The probe sends no request until Run is pressed. It freezes JSON and generates one UUID per diagnostic; concurrent clicks share a promise, retries retain body/UUID. Reloading or Start a new probe creates a new diagnostic identity, so do not use this tool for real orders. No automatic retries or persistent customer storage.

Test text/plain first, then application/json with a new safe diagnostic. Inspect Web Inspector Network and Console for OPTIONS, POST, redirects, final origin, response type and CORS errors. Do not share response bodies or redirect query strings containing tokens. The tool reports only response keys and origin, not body values. Capture actual body privately for contract review with sensitive values redacted.

A readable JSON response proves browser transport only. Validate actual success shape, requestId correlation, durable saved state, order ID, duplicate replay and notification-failure behavior before exposing success UI. HTTP 200, fetch resolution, or an ok field alone does not establish order acceptance. Timeout/CORS failures may occur after a write: preserve identity and do not tell a customer the order definitely failed. Localhost success does not prove the production origin works; the exact origin needs a controlled test before public enablement.

## CORS and smallest fallback

Apps Script Content Service redirects to script.googleusercontent.com. application/json generally triggers a CORS preflight; text/plain can avoid preflight if doPost parses e.postData.contents, but response CORS still applies. No no-cors or JSONP workaround. Command-line fetch cannot verify browser CORS.

If deployment testing cannot reliably read and verify the response, propose one same-origin Cloudflare Pages Function at /api/order-inquiry (or a routed Worker if deployment tooling requires it). It validates size and input, verifies Turnstile and rate limits, and forwards to the EXISTING Apps Script writer. It follows only approved Google redirect hosts with bounded timeouts, checks the documented JSON response and returns sanitized status. It must not append to Sheets or send a second owner email.

Require server-to-server authentication checked by Apps Script before writes (for example a signed, timestamped envelope with a Worker secret and Apps Script Script Properties secret). Do not put that secret in NEXT_PUBLIC variables or browser code. Account for Apps Script's request/header limitations when agreeing the envelope. A public Apps Script endpoint that still accepts unsigned orders bypasses proxy protections. CORS is not spam protection.

Review requestId handling before retries: lock-protected check/write, persisted requestId linked to saved order, same-ID changed-payload conflict, concurrent requests, and crash after append before dedup marker. Email failure must not trigger another order append. A browser UUID alone does not provide durable idempotency. If Apps Script cannot guarantee safe replay, hold unknown outcomes for reconciliation rather than automatically re-posting. Do not import the old direct-Sheets coordinator as a second writer.

## UI/security review and launch gates

Current source has native labels, fieldsets/legends, conditional aria-describedby errors, focusable error summary, autocomplete, numeric input mode, responsive grids and short textareas. Existing tests cover all purposes, conditional resets, invalid values, and parsed data. No browser/mobile visual audit was performed this turn. Keep existing unavailable notice and disabled submit button.

After response verification: add Korean/English pending, confirmed-receipt (not confirmed-order), validation, and unknown-outcome copy in src/content. Disable repeated clicks, retain fields on errors, announce status, and provide an explicit safe retry preserving the original UUID and payload. Edits after an unknown outcome need reconciliation rather than silently minting a second order. Confirm reload recovery policy without storing sensitive inquiry data unnecessarily.

Remaining gates: exact production-origin and Safari verification; isolated saved/duplicate receipt test; server validation and abuse controls; durable dedup tests; owner approval of any proxy/auth changes; bilingual interaction/mobile tests. Do not deploy or enable submissions yet.

## Checks

```sh
node --test tests/*.test.mjs
npm run lint
npm run format:check
```

Transport unit tests use mocks, not Google. They test bad inputs, stable identity/concurrent sends, HTTP/HTML/JSON/network failures and no false acceptance. The mapper and response handler are implemented and tested with mocks. Backend concurrency/crash behavior and real order receipt remain untested; the customer form remains disconnected.

References: [Google Content Service redirects](https://developers.google.com/apps-script/guides/content), [MDN CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS), [MDN Fetch response handling](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch).

## Browser evidence — 2026-11-14

Tested the owner-provided /exec deployment from http://127.0.0.1:4178 in the in-app browser. Fixture: {"website":"transport-probe"}, plus a generated requestId. In the supplied doPost implementation this returns before normalization, sheet access or email. No customer fields or valid order were sent.

- text/plain;charset=UTF-8: readable HTTP 200 JSON, redirected true, final origin https://script.googleusercontent.com, response keys ["ok"]. This is transport evidence, NOT a saved-order receipt.
- application/json: no verifiable readable response. Captured browser logs supplied no additional error detail; do not claim a diagnosed specific CORS failure from this alone.
- No no-cors requests. No production-origin, Safari-native, real save or mail-delivery test.

Direct transport is possible in this observed environment; it is not yet a launch-ready integration. Prefer the same-origin authenticated proxy described above if public spam protection cannot be enforced reliably in Apps Script. The current global throttle is not per-client protection, and an unsigned public Apps Script URL would bypass proxy-only restrictions.

Next owner steps: confirm deployed source version, provide an isolated test sheet and notification destination for saved/duplicate tests, choose direct backend-verified anti-bot protection versus an authenticated proxy, and confirm notification trigger status. No trigger, backend or deployment change has been made here.

Validation: all 24 tests passed; repository lint, formatting and TypeScript checks passed. Static build passed with webpack and the Cloudflare Pages postbuild script, producing /ko/order and /en/order. The initial sandboxed build could not resolve Google Fonts; the network-enabled build passed. No application form wiring or public enablement was performed.

## Follow-up browser verification — 2026-11-14

Local configuration check: neither public route supplies submissionEndpoint. No Apps Script deployment URL was found in the worktree or integration checkout's environment files (values were not printed). The supplied URL was entered only in the localhost diagnostic UI. Public submissions remain disabled.

Fresh in-app browser results from http://127.0.0.1:4178:

- text/plain honeypot: HTTP 200, readable {ok:true}, redirect to https://script.googleusercontent.com.
- Explicit retry: same UUID and same payload, readable result again. This proves transport retry identity, not saved-order deduplication.
- Empty fixture plus generated UUID: HTTP 200, readable {ok:false,error:"INVALID_ORDER_PURPOSE"}. Supplied normalizeOrder_ rejects this before saveInquiry_ or any email function.

No valid order or customer information was submitted. No no-cors workaround. The diagnostic now displays only a boolean application outcome and recognized error code, plus existing transport metadata; it never marks an order accepted. All 30 mocked/unit tests passed after this change.

The newer supplied source has A–AB headers. Contact Method and Pickup Location are optional; the form does not collect them, so the mapper omits them and Apps Script leaves them blank. Ready Email Sent and Ready Notification Status are backend-only. The Ready handler sends only when Contact Method is email; an optional email address alone does not opt in. Staff must set contact method before changing to Ready; a manual-contact marker is sticky. No additional notification path is introduced here.

Exact launch blocker: full saved receipt (ok, matching orderId, duplicate:false) and replay (same orderId, duplicate:true) have not been exercised end to end against the deployed writer. Production success would write a row and attempt owner email, prohibited for this verification. Provide a separate spreadsheet-bound test deployment, with OWNER_EMAIL unset and notification triggers absent/disabled in that test copy, and explicitly authorize clearly labelled synthetic rows there. Confirm deployed code version and test /exec URL. Then test all purposes, replay the same ID, and verify only one test row per ID. Test the final site origin and Safari before launch.

If direct response reading fails in supported browsers or the final origin, the smallest fallback is one same-origin routed Cloudflare Worker /api/order-inquiry forwarding to the existing Apps Script writer. Validate body and Turnstile, rate-limit, preserve requestId, bound response time and Google redirects, validate correlated receipts, and return sanitized JSON. Require Apps Script to verify a server-only signed envelope before any writes, so callers cannot bypass proxy protection through the public /exec URL. No Sheets credentials, secondary writer, owner-email sender or Ready-email sender belongs in that proxy. This architecture is proposed only; no deployment or backend change is authorized or performed.

The fresh application/json honeypot comparison again produced no verifiable response. This observation does not by itself identify the failing redirect/preflight hop. Use the verified text/plain transport for further isolated testing; do not treat this failure as evidence that no server processing occurred.
