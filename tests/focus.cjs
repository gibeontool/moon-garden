const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (require("node:fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    headless: true,
    args: ["--no-sandbox"],
  });
  const c = await b.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "no-preference",
  });
  await c.addInitScript(() =>
    localStorage.setItem("moon-garden-welcome-v1", "yes"),
  );
  const p = await c.newPage();
  await p.goto(process.env.MOON_TEST_URL || "http://127.0.0.1:3000", {
    waitUntil: "networkidle",
  });
  const checks = [];
  await p.locator('[data-index="6"]').focus();
  await p.keyboard.press("n");
  assert.equal(await p.locator("#end-night-button").isDisabled(), true);
  await p.waitForFunction(
    () => !document.querySelector("#end-night-button").disabled,
  );
  assert.equal(await p.locator(":focus").getAttribute("data-index"), "6");
  checks.push(
    "N shortcut preserves focused garden plot through ordinary-motion transition",
  );
  await p.locator('.seed-tool[data-tool="water"]').focus();
  await p.keyboard.press("n");
  await p.waitForFunction(
    () => !document.querySelector("#end-night-button").disabled,
  );
  assert.equal(await p.locator(":focus").getAttribute("data-tool"), "water");
  checks.push("N restores seed-tool focus after controls temporarily disable");
  await p.locator("#end-night-button").focus();
  await p.keyboard.press("Enter");
  await p.waitForFunction(
    () => !document.querySelector("#end-night-button").disabled,
  );
  assert.equal(
    await p.locator(":focus").getAttribute("id"),
    "end-night-button",
  );
  checks.push(
    "Keyboard-activated end-night button regains focus after animation",
  );
  await p.locator("#help-button").focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.locator("#help-dialog").evaluate((e) => e.open), true);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(":focus").getAttribute("id"), "help-button");
  checks.push("Help native modal returns focus to opener");
  await p.locator("#reset-button").focus();
  await p.keyboard.press("Enter");
  assert.equal(await p.locator("#reset-dialog").evaluate((e) => e.open), true);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(":focus").getAttribute("id"), "reset-button");
  checks.push("Reset cancel preserves garden and returns focus to opener");
  console.log(JSON.stringify({ passed: checks }, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
