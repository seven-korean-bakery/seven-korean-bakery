import test from "node:test";
import assert from "node:assert/strict";
import { isPreviewReplayBuild } from "../src/lib/preview-mode.ts";
import { replayFixture, previewReplay } from "../src/lib/preview-replay.ts";
import { prepareAppsScriptOrder } from "../src/lib/apps-script-order.ts";

test("replay build gate rejects production, local and unrelated branches", () => {
  for (const env of [
    {},
    { CF_PAGES: "1", CF_PAGES_BRANCH: "main" },
    { CF_PAGES: "1", CF_PAGES_BRANCH: "feature/other" },
    { CF_PAGES_BRANCH: "feature/apps-script-integration" },
  ])
    assert.equal(isPreviewReplayBuild(env), false);
  assert.equal(
    isPreviewReplayBuild({
      CF_PAGES: "1",
      CF_PAGES_BRANCH: "feature/apps-script-integration",
    }),
    true,
  );
});

test("replay transport rejects changed customer data and production origin before fetch", async () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, "location");
  Object.defineProperty(globalThis, "location", {
    configurable: true,
    value: {
      origin: "https://seven-korean-bakery.pages.dev",
      hash: "#test=unused",
    },
  });
  try {
    for (const locale of ["ko", "en"]) {
      const fixture = replayFixture(locale);
      const prepared = prepareAppsScriptOrder(
        fixture.values,
        locale,
        "2027-01-15",
        () => fixture.requestId,
      );
      assert.equal(prepared.success, true);
      await assert.rejects(
        previewReplay(prepared.payload, locale).send(),
        /Unexpected preview origin/,
      );
      await assert.rejects(
        previewReplay(
          { ...prepared.payload, customerName: "Changed" },
          locale,
        ).send(),
        /Unexpected test fixture/,
      );
    }
  } finally {
    if (prior) Object.defineProperty(globalThis, "location", prior);
    else delete globalThis.location;
  }
});
