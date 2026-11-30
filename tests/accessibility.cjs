const { chromium } = require("playwright");
const assert = require("node:assert/strict");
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
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  await page.goto(process.env.MOON_TEST_URL || "http://127.0.0.1:3000");
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  for (const flow of ["welcome", "garden", "help", "mobile", "result"]) {
    if (flow === "garden") await page.locator("#begin-button").click();
    if (flow === "help") await page.locator("#help-button").click();
    if (flow === "mobile") {
      await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (flow === "result") {
      for (let night = 0; night < 7; night++) {
        await page.locator("#dock-end-night").click();
        await page.waitForFunction(
          () => !document.querySelector("#dock-end-night").disabled,
        );
      }
    }
    const violations = await page.evaluate(async () => {
      const result = await axe.run(document, {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"],
        },
      });
      return result.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target),
      }));
    });
    assert.deepEqual(violations, [], `${flow} accessibility audit`);
    console.log(
      `PASS: ${flow} — zero axe-core WCAG A/AA and best-practice violations.`,
    );
  }
  await browser.close();
})().catch(async (error) => {
  console.error(error);
  await browser?.close();
  process.exitCode = 1;
});
