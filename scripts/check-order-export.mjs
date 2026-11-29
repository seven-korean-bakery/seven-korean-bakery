// Run after each build: node scripts/check-order-export.mjs production|preview
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
const mode = process.argv[2];
assert.ok(["production", "preview"].includes(mode));
for (const locale of ["ko", "en"]) {
  const html = readFileSync(`out/${locale}/order.html`, "utf8");
  assert.ok(html.includes("<form"), `${locale}: missing form`);
  for (const id of [
    "name",
    "purpose-event",
    "purpose-everyday",
    "purpose-favors",
  ]) {
    const tag = html.match(new RegExp(`<input\\b[^>]*id="${id}"[^>]*>`))?.[0];
    assert.ok(
      tag && !/\bdisabled(?:=|\s|>)/.test(tag),
      `${locale}: ${id} must be editable`,
    );
  }
  assert.ok(
    html.includes(
      locale === "en" ? "Submission unavailable" : "온라인 접수 준비 중",
    ),
  );
  assert.ok(
    html.includes(
      locale === "en"
        ? "Check details (does not send)"
        : "입력 내용 확인 (전송되지 않음)",
    ),
  );
  assert.ok(!html.includes("SYNTHETIC TEST"));
  const replayPath = `out/${locale}/order/replay.html`;
  if (mode === "preview") {
    const replay = readFileSync(replayPath, "utf8");
    assert.ok(replay.includes("SYNTHETIC TEST"));
    assert.ok(/<input\b[^>]*id="name"[^>]*\bdisabled/.test(replay));
  } else if (existsSync(replayPath)) {
    assert.ok(
      !readFileSync(replayPath, "utf8").includes("<form"),
      "Production must not export a replay form",
    );
  }
}
console.log(
  `${mode}: both forms editable and non-submitting; replay isolation verified.`,
);
