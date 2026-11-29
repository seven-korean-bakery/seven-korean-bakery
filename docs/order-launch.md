# Production installation and launch — pending approval

PR #11 remains Draft. No step below has been applied to production. The owner confirmed the isolated TEST prelaunch diagnostic passed. Production submissions stay disabled by default.

## One production installation file

Install **only `apps-script/Code.gs`** in the existing production spreadsheet-bound Apps Script project. Do not bulk-copy a folder. There is no separate Intake.gs to install. Code.gs includes validation, the A–AB writer, 20 new reservations per rolling ten minutes, lock-protected ORD-UUID deduplication, owner notifications, and the existing Ready workflow.

`tests/apps-script/` contains TEST editor diagnostics and sample helpers; never copy these into production. `scripts/apps-script-probe/` and the separate Preview replay routes are testing tools, not installation files. No service-account key or second Sheets writer is needed. No schema migration is required for the existing exact A–AB sheet.

## Review legacy notifications before editing production source

Installable triggers execute saved editor code, not the version pinned to the web app. Therefore a safe source update needs a maintenance window even while website intake is disabled.

1. Obtain rollout approval and a staff maintenance window. Stop staff edits to status/contact fields and any manual notification runs. Record each existing trigger's handler, owner, event type and schedule. Have every trigger owner account check its own triggers; one account's trigger list is not a complete project-wide inventory.
2. Back up the bound source, deployed version, A–AB sheet and status validation, script-property values, and trigger inventory in private staff storage. Do not put order data or properties into Git. Record the production deployment ID/URL and spreadsheet binding separately from TEST.
3. Before saving changed source, have the trigger owners temporarily remove the notification retry timers and Ready edit/retry triggers. Wait for in-flight executions to finish and inspect Executions. Pause any direct intake clients too; disabling a webpage does not disable a publicly callable web app. Agree on a direct-intake maintenance plan before continuing.
4. Review each legacy row's column P against the owner's Sent mailbox, execution history and staff notes. An absent email alone is not conclusive proof that sending never occurred. Do not bulk-reset statuses. Record decisions by order ID in private staff notes.

| Column P state            | Required decision before timers resume                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sent                      | Preserve; never requeue.                                                                                                                                                                  |
| Pending                   | Check whether it is a legitimate unsent inquiry or an old TEST/backlog row. Retain Pending only if sending is deliberately approved; hold uncertain or unwanted sends as Review required. |
| Failed                    | Old code may have sent mail before recording a failure. Keep Failed only when staff establish no send was attempted and approve retry. Otherwise use Review required.                     |
| Sending / Review required | Do not auto-retry. Investigate delivery and record a staff decision; only clearly unsent, approved rows may become Failed.                                                                |
| Blank / unfamiliar        | Investigate; do not convert automatically to Pending.                                                                                                                                     |

5. Review Ready notifications separately: M=order status, Y=contact method, Z=sticky sent/manual marker, AA=Ready notification status. Never clear Z, change order status to Ready for testing, or copy P values into AA. Preserve Sent/Manual markers. Sending/Review required/Missing email require staff review; the Ready timer only attempts Ready rows with empty Z and AA blank/Failed. Missing contact method remains manual even if an email exists.
6. Do not run the manual Ready requeue function during maintenance. After normal operation resumes, it is staff-only and requires verification of previous delivery, Ready status, empty Z and email contact method. It must not be used as a bulk repair tool.

## Update the bound application safely

1. Check the exact existing A–AB header names/order against Code.gs and verify the production binding. Stop on a mismatch. Do not run setupOrdersSheet or trigger installers as a convenient repair: these can change headers/validation.
2. Replace the entire production Code.gs with the reviewed file. Remove old duplicate application definitions (including any Intake.gs) after backup. Keep unrelated approved business scripts only after checking function/constant conflicts. Do not copy TEST diagnostic functions, synthetic row generators, or TEST spreadsheet identifiers.
3. Preserve production OWNER_EMAIL and the existing INTAKE_RECENT_V1 property. Do not reset rate reservations. Retired RATE_* keys are ignored and need no cleanup for rollout. Check timezone America/Vancouver and the intended production owner executing the web app.
4. Save and review editor source while triggers remain paused. Saving does not update the published /exec version. After separate approval publish a new version on the existing production deployment, retaining its access policy, identity, and URL. Record the new and rollback versions. Do not invoke doPost with a sample order in production without specific authorization.
5. Restore exactly the recorded and approved trigger schedules/owners after legacy rows are reviewed. Use the trigger UI to avoid installer side effects and duplicates. Restore staff editing only after checking the inventory. Restored timers can immediately process approved Pending/Failed backlog; agree on that before restoring them.
6. Owner and Ready notifications remain exclusively in Apps Script. A successful intake receipt does not prove email delivery. Monitor Pending/Failed and investigate Sending/Review required without automatic ambiguous retries.

## Explicit frontend launch configuration

The static build returns no production submission config unless **all** conditions pass:

- Cloudflare system values `CF_PAGES=1` and `CF_PAGES_BRANCH=main` (do not override these).
- `ORDER_SUBMISSIONS_ENABLED=true` exactly. Default is false/absent.
- `ORDER_APPS_SCRIPT_URL`: the separately verified production HTTPS `/exec` URL, without query/fragment.
- `ORDER_APPS_SCRIPT_SHA256`: lowercase SHA-256 of that exact URL. A mismatch or the known TEST endpoint fingerprint disables sending.
- `ORDER_PRODUCTION_ORIGIN`: exact approved HTTPS origin without path, trailing slash, credentials or port. Pages preview origins are rejected. The browser checks its actual origin again before every send.

Use `.env.example` as the safe reference. No real endpoint or enabled flag is configured by this change. Put approved values only into the Pages **Production** environment after launch approval, not shared/Preview variables and not NEXT_PUBLIC variables. These values are captured at build time. A static enabled build includes the endpoint/origin publicly; the endpoint is not a secret and this frontend gate is not backend authentication.

To compute the fingerprint locally without printing an endpoint into chat, set ORDER_APPS_SCRIPT_URL in the shell environment and run:

```sh
node -e 'console.log(require("node:crypto").createHash("sha256").update(process.env.ORDER_APPS_SCRIPT_URL).digest("hex"))'
```

A flag alone, a URL fragment, localStorage, a TEST URL, an unrelated branch, or a mismatched browser origin cannot activate production submission. Editable forms retain local validation when disabled; fixed-ID replay tests remain separate. Enabled forms reuse the existing mapper, UUID session, immutable retry body, honeypot, bilingual loading/error/receipt UI and unknown-outcome edit lock. Reloading still loses the in-memory attempt: keep the page open after an uncertain response and contact staff rather than starting again.

After approval: verify the exact Apps Script version, obtain a successful production-mode CI build, review an isolated TEST equivalent of the editable submission flow, verify native Safari and the intended final origin, then authorize the frontend deployment separately. No production sample order or email test is authorized by this document.

## Rollback and limits

Set ORDER_SUBMISSIONS_ENABLED=false and rebuild/redeploy after rollback authorization. Changing a variable alone cannot change an existing static deployment; old cached pages/open tabs may retain enabled config. For immediate backend protection, pause/disable the web app through an approved incident procedure. Preserve sheet IDs, rows and rate state. Restoring an old web app version does not roll back editor code used by triggers: coordinate source and trigger restoration during maintenance, and do not restore the old notifier blindly over ambiguous email states.

The global limit protects new writes/owner-send attempts, not execution capacity or a daily mailbox budget. Duplicate requests return before rate reservation and never initiate owner notifications. CORS and honeypots are not authentication. Introduce a Worker with server-verified Turnstile/per-client throttling if abuse exhausts the global allowance; authenticate Worker-to-Apps-Script requests so callers cannot bypass it. Do not introduce another Sheets writer or notifier.

Launch blockers: review approval; private production binding/version/trigger and legacy-mail audit; explicit endpoint/fingerprint/origin approval; Safari/final-origin editable-flow verification; a separately authorized production release and monitoring owner. Production remains off until those decisions are made.
