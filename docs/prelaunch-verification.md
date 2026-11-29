# TEST prelaunch verification — 2026-11-19

Update 2026-11-28: the owner confirmed that the TEST prelaunch read-only diagnostic passed. The private row, notification and rate-state check is now owner-verified; raw diagnostic output was not independently inspected. The remaining hosted preview verification must use a deployment-specific URL matching the new feature commit.

Production, deployments, Git commits, and public submission flags were not changed.

## Live browser evidence

A localhost in-app browser used the actual `createAppsScriptAttempt` client against the pinned TEST endpoint. Exactly one new synthetic identity was allocated and persisted in ignored `.env.prelaunch-fixture.local` before any network request:

`ORD-4b953e12-baf5-465b-98a4-015ecf752efe`

- New Everyday inquiry: HTTP 200, `ok:true`, matching order ID, `duplicate:false`.
- First receipt was deliberately discarded by the harness to simulate a lost acknowledgement; client state became `unknown`.
- User-style retry used the immutable payload and original ID: HTTP 200, matching ID, `duplicate:true`, client state `received` (not order confirmed).
- Both responses were readable JSON after redirect to `https://script.googleusercontent.com`. Requests used CORS, omitted credentials, and sent `text/plain;charset=UTF-8` JSON. No opaque/no-cors success assumptions.
- Invalid input using the same ID returned `INVALID_ORDER_PURPOSE`.
- Nonempty honeypot using the same ID returned only `{ok:true}`; this is not a receipt.
- TEST OWNER_EMAIL absence and lack of installed triggers were owner-confirmed. The reviewed new-write notifier exits when OWNER_EMAIL is absent; duplicate requests do not invoke it. No email API or notification trigger was deliberately invoked by the test harness. Actual mailbox logs were not inspected.

The ignored evidence image is `.env.prelaunch-browser-evidence.local.jpg`. The local harness `node scripts/apps-script-probe/prelaunch.mjs` serves only 127.0.0.1:4191. It requires the pinned TEST URL in `.env.apps-script-test.local`. Keep the fixture file: deleting it would allocate a new identity on restart. Do not restart tests with a new fixture without authorization. This script is outside Next's exported assets.

## Read-only state verification (owner confirmed passed)

The available browser is not signed in to Google Sheets; native Safari automation timed out. HTTP receipts do not independently prove exact sheet row counts or private Script Properties.

Paste `tests/apps-script/TestPrelaunchReadOnly.gs` into a separate TEST editor file and run `diagnosePrelaunchInquiryReadOnly`. It checks the TEST spreadsheet ID before any further reads. It does not call application functions or write cells/properties, acquire locks, install triggers, or send mail. Expected:

- `binding: TEST_MATCH`, `exactMatches: 1`.
- `orderStatus: New`, `notificationStatus: Pending`, `readyMarkersEmpty: true`.
- `ownerEmailAbsentOrEmpty: true`, `installedTriggerCount: 0`.
- `rate.present: true`; latest reservation timestamp corresponds to this new inquiry. If no intervening new inquiries were submitted, expect `storedCount: 1` because earlier reservations are outside the rolling window. Stored timestamps are only pruned on a new reservation; elapsed time does not itself remove the property.

The rate state holds timestamps, not order IDs. A matching timestamp corroborates reservation but is not an identity-to-rate audit log. Mock tests verify duplicate requests do not consume slots or send notifications. Do not reset properties to test this.

## Website and remaining checks

The actual local English and Korean forms were opened and their required-field errors inspected. Honeypot DOM checks confirmed a translated label, hidden ancestor, `tabIndex=-1`, optional status and autocomplete off; it is absent from the accessibility tree. Validation messages and the disabled submission controls remain intact. Existing pending/received/unknown/rejected session tests still pass.

Native Safari needs a manual recheck. The attempted Cloudflare alias `feature-apps-script-integration.seven-korean-bakery.pages.dev` returned Deployment Not Found; obtain the actual active preview URL before claiming hosted re-verification. No new preview was deployed. Production enablement and full editable-customer UI remain separate, unapproved release work.

See `order-launch.md` for the manual production source installation, notification review, versioning and rollback checklist. Install only apps-script/Code.gs; TEST editor helpers live under tests/apps-script/.

## Local validation results

- 40 automated tests passed, including honeypot payload/retry coverage and standalone Code.gs integrity.
- ESLint, repository Prettier check, diagnostic JavaScript formatting and git whitespace checks passed.
- `npm run build -- --webpack` passed compilation, TypeScript, static generation of both locales, and postbuild. Default Turbopack was blocked by a local worker-port permission error; it must be rechecked in the target CI environment. No bundler configuration was changed.
- Exported Korean and English pages retain disabled submission controls and the honeypot. No Apps Script endpoint appears in their HTML. The local prelaunch harness is not an exported route.
- Missing worktree-local dependencies were installed with `npm ci --ignore-scripts --offline`; package manifests and lockfile were not changed.

## Editable Safari preview and separate replay routes

The standard `/ko/order` and `/en/order` routes are now editable validation-only forms in every build. Purpose selection and conditional inputs work normally. “Check details” validates locally; submission stays disabled. A `#test=...` fragment or query string cannot activate a submission session on these routes. No new inquiry is sent while testing input, validation, or purpose changes.

The fixed-ID fixtures moved to `/ko/order/replay` and `/en/order/replay`. Only the designated Cloudflare feature Preview build exports these forms; production returns not-found. Replay fields remain intentionally locked and the pinned TEST endpoint fragment is still required. Do not use the replay pages to test editable customer inputs. The existing fixed IDs and retry behavior have not changed.

Manual Safari checklist on the new deployment-specific URL:

1. Open each normal order route (no TEST fragment needed). Type into name, phone and optional email; switch Event, Everyday and Favors.
2. Check Event Other, allergy details, and Favors lid printing reveal/hide their dependent fields; switching purposes clears irrelevant values.
3. Click Check details with missing or invalid inputs and confirm translated linked errors and focus. Fill valid synthetic data and confirm the message says nothing was sent.
4. Confirm the submission button stays disabled and no Apps Script POST appears in Network, including when an old TEST fragment is present.
5. Use the separate replay routes only for the previously authorized fixed-ID transport checks. Never replace their fixtures with customer information.

Run `node scripts/check-order-export.mjs production` after a normal build and `node scripts/check-order-export.mjs preview` after the designated Preview build to check interactive inputs, disabled submission and replay isolation in both static locale exports.
