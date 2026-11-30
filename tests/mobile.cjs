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
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  const p = await c.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const key = "moon-garden-save-v1";
  const get = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  await p.goto(process.env.MOON_TEST_URL || "http://127.0.0.1:3000", {
    waitUntil: "networkidle",
  });
  assert.equal(await p.locator(".mobile-dock").isVisible(), false);
  await p.locator("#begin-button").tap();
  assert.equal(await p.locator(".mobile-dock").isVisible(), true);
  const checks = [];
  // Screen-fixed dock must remain usable while the garden is in view, and synchronize the larger tools.
  await p.locator('.dock-tool[data-tool="water"]').tap();
  assert.equal((await get()).tool, "water");
  assert.equal(
    await p
      .locator('.seed-tool[data-tool="water"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.locator('[data-index="12"]').tap();
  assert.equal((await get()).state.plants[12].watered, true);
  assert.equal(
    await p.locator("#dock-actions").textContent(),
    "2 actions left",
  );
  checks.push(
    "Touch dock selects tool, stays available at board, syncs main tools and action count",
  );
  await p.locator('.dock-tool[data-tool="moonbell"]').tap();
  await p.locator('[data-index="1"]').tap();
  await p.locator('.dock-tool[data-tool="poppy"]').tap();
  await p.locator('[data-index="2"]').tap();
  assert.equal(
    await p.locator("#dock-actions").textContent(),
    "0 actions left",
  );
  await p.locator("#dock-end-night").tap();
  assert.equal(await p.locator("#dock-end-night").isDisabled(), true);
  assert.equal(
    await p.locator('.dock-tool[data-tool="water"]').isDisabled(),
    true,
  );
  await p.waitForFunction(
    () => !document.querySelector("#dock-end-night").disabled,
  );
  assert.equal((await get()).state.night, 2);
  assert.equal((await get()).state.plants[12].growth, 2);
  assert.equal(
    await p.locator("#dock-actions").textContent(),
    "3 actions left",
  );
  checks.push(
    "Three touch actions, night transition lock, bloom growth and refreshed dock counts",
  );
  // Tablet/desktop breakpoint must preserve selected state, and mobile dock vanishes on desktop.
  await p.setViewportSize({ width: 1024, height: 900 });
  assert.equal(await p.locator(".mobile-dock").isVisible(), false);
  assert.equal(
    await p
      .locator('.seed-tool[data-tool="poppy"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await p.locator(".mobile-dock").isVisible(), true);
  assert.equal(
    await p
      .locator('.dock-tool[data-tool="poppy"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  checks.push(
    "Resize between phone and desktop keeps selection and gameplay state",
  );
  await p.locator("#help-button").tap();
  assert.equal(await p.locator(".mobile-dock").isVisible(), false);
  await p.locator('.dialog-close[data-close="help-dialog"]').tap();
  assert.equal(await p.locator(".mobile-dock").isVisible(), true);
  checks.push("Dock is hidden during native modal and returns when closed");
  await p.locator("#sound-button").tap();
  assert.equal(
    await p.locator("#sound-button").getAttribute("aria-pressed"),
    "true",
  );
  await p.reload({ waitUntil: "networkidle" });
  assert.equal(
    await p.locator("#sound-button").getAttribute("aria-pressed"),
    "true",
  );
  assert.equal((await get()).state.night, 2);
  checks.push(
    "Sound preference and garden survive phone reload without audio errors",
  );
  for (let n = 2; n <= 7; n++) {
    await p.locator("#dock-end-night").tap();
    await p.waitForFunction(
      () => !document.querySelector("#dock-end-night").disabled,
    );
  }
  assert.equal(await p.locator("#result-dialog").evaluate((e) => e.open), true);
  assert.equal(await p.locator(".mobile-dock").isVisible(), false);
  await p.locator('[data-close="result-dialog"]').tap();
  assert.equal(
    await p.locator("#dock-end-night").textContent(),
    "Your story ☾",
  );
  assert.equal(
    await p.locator('.dock-tool[data-tool="moonbell"]').isDisabled(),
    true,
  );
  await p.locator("#dock-end-night").tap();
  assert.equal(await p.locator("#result-dialog").evaluate((e) => e.open), true);
  await p.locator("#play-again").tap();
  assert.equal((await get()).state.night, 1);
  assert.equal(
    await p.locator("#dock-actions").textContent(),
    "3 actions left",
  );
  assert.equal(
    await p.locator('.dock-tool[data-tool="moonbell"]').isEnabled(),
    true,
  );
  checks.push(
    "Mobile result, finished story, disabled planting and replay all work",
  );
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ passed: checks, errors }, null, 2));
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
