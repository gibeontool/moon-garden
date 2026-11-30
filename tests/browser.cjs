const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url = process.env.MOON_TEST_URL || "http://127.0.0.1:3000";
let browser;

(async () => {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (require("node:fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    args: ["--no-sandbox"],
  });
  const errors = [],
    failures = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [720, 900],
    [768, 1024],
    [1024, 768],
    [1280, 900],
    [1440, 900],
    [1920, 1080],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("requestfailed", (request) => failures.push(request.url()));
    page.on("response", (response) => {
      if (response.status() >= 400)
        failures.push(`${response.status()} ${response.url()}`);
    });
    await page.goto(url, { waitUntil: "networkidle" });
    const visibleWelcome = await page
      .locator("#begin-button")
      .evaluate((button) => {
        const buttonRect = button.getBoundingClientRect(),
          dialogRect = button.closest("dialog").getBoundingClientRect();
        return (
          buttonRect.top >= dialogRect.top &&
          buttonRect.bottom <= dialogRect.bottom
        );
      });
    assert(visibleWelcome, `Welcome action visible at ${width}×${height}`);
    await page.locator("#begin-button").click();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      `No overflow at ${width}px`,
    );
    const captionGap = await page.evaluate(
      () =>
        document.querySelector(".scene-bottom").getBoundingClientRect().top -
        document.querySelector("#garden").getBoundingClientRect().bottom,
    );
    assert(
      captionGap >= 8,
      `Garden caption has room at ${width}px (gap ${captionGap})`,
    );
    await page.close();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(failures, []);
  const page = await browser.newPage();
  await page.goto(url);
  await page.locator("#begin-button").click();
  await page.locator("#end-night-button").click();
  await page.locator("#help-button").focus();
  await page.waitForFunction(
    () => !document.querySelector("#end-night-button").disabled,
  );
  assert.equal(
    await page.locator(":focus").getAttribute("id"),
    "help-button",
    "Night transition respects intentional focus changes",
  );
  await page.locator('.seed-tool[data-tool="moonbell"]').click();
  await page.locator('.plot[data-index="1"]').click();
  await page.locator("#undo-button").focus();
  await page.keyboard.press("Enter");
  assert.equal(
    await page.locator(":focus").getAttribute("data-index"),
    "1",
    "Final undo returns focus to garden",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".moon-paper")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  console.log(
    "PASS: 8 viewport layouts, welcome visibility, caption clearance, zero console/network errors, focus races, final undo, reduced motion.",
  );
  // The portable build must remain playable with the network completely unavailable.
  const offline = await browser.newContext({ reducedMotion: "reduce" });
  const portable = await offline.newPage();
  const portableErrors = [];
  portable.on("pageerror", (error) => portableErrors.push(error.message));
  await portable.goto(`${url}/dist/index.html`, { waitUntil: "networkidle" });
  await offline.setOffline(true);
  await portable.locator("#begin-button").click();
  assert.equal(
    await portable
      .locator('.seed-tool[data-tool="water"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await portable.locator('.plot[data-index="12"]').click();
  assert.equal(await portable.locator("#actions-count").textContent(), "2");
  for (let night = 0; night < 7; night++) {
    await portable.locator("#end-night-button").click();
    await portable.waitForFunction(
      () => !document.querySelector("#end-night-button").disabled,
    );
  }
  assert.equal(
    await portable.locator("#result-dialog").evaluate((dialog) => dialog.open),
    true,
  );
  await portable.locator('[data-close="result-dialog"]').click();
  assert.equal(
    await portable.locator(":focus").getAttribute("id"),
    "end-night-button",
  );
  assert.deepEqual(portableErrors, []);
  await offline.close();
  console.log(
    "PASS: Self-contained build loaded, played through dawn with the network disabled, and restored result-dialog focus.",
  );
  await browser.close();
})().catch(async (error) => {
  console.error(error);
  await browser?.close();
  process.exitCode = 1;
});
