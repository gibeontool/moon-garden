const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const URL = process.env.MOON_TEST_URL || "http://127.0.0.1:3000";
const KEY = "moon-garden-save-v1";
const LIGHT = [
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 4],
  [0, 1],
  [1, 2],
  [2, 3],
];
const NEED = { moonbell: 2, poppy: 2, starflower: 3 };
const PTS = { moonbell: 10, poppy: 10, starflower: 20 };
const results = [];
let browser;
(async () => {
  browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (require("node:fs").existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined),
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 1100 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const get = () =>
    page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  const s = async () => JSON.stringify((await get()).state);
  const action = async (type, index) => {
    await page.locator(`.seed-tool[data-tool="${type}"]`).click();
    await page.locator(`.plot[data-index="${index}"]`).click();
  };
  const end = async () => {
    await page.locator("#end-night-button").click();
    await page.waitForFunction(
      () => !document.querySelector("#end-night-button").disabled,
    );
  };
  await page.goto(URL, { waitUntil: "networkidle" });
  assert.equal(
    await page.locator("#welcome-dialog").evaluate((e) => e.open),
    true,
  );
  await page.locator("#begin-button").click();
  assert.equal(
    (await get()).tool,
    "water",
    "First suggested move is ready to water",
  );
  await page.locator('.seed-tool[data-tool="moonbell"]').click();
  // Invalid operations must leave action count and every plot unchanged.
  const initial = await s();
  await action("moonbell", 6);
  assert.equal(await s(), initial);
  await action("water", 0);
  assert.equal(await s(), initial);
  results.push(
    "Occupied-plot and empty-water actions rejected without spending actions",
  );
  await action("water", 6);
  const water = await get();
  assert.equal(water.state.actions, 2);
  assert.equal(water.state.plants[6].watered, true);
  await action("water", 6);
  assert.equal(await s(), JSON.stringify(water.state));
  await page.locator("#undo-button").click();
  assert.equal(await s(), initial);
  results.push("Water once per night; undo restores exact previous state");
  await action("poppy", 0);
  const saved = await get();
  await page.reload({ waitUntil: "networkidle" });
  assert.deepEqual(await get(), saved);
  assert.equal(
    await page.locator("#welcome-dialog").evaluate((e) => e.open),
    false,
  );
  await page.keyboard.press("z");
  assert.equal(await s(), initial);
  results.push("Reload restores exact garden, selected tool and undo history");
  // Check roving keyboard navigation including wrapping and activation.
  await page.locator('[data-index="0"]').focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator(":focus").getAttribute("data-index"), "4");
  await page.keyboard.press("ArrowUp");
  assert.equal(await page.locator(":focus").getAttribute("data-index"), "19");
  await page.keyboard.press("Home");
  assert.equal(await page.locator(":focus").getAttribute("data-index"), "15");
  await page.keyboard.press("Control+Home");
  assert.equal(await page.locator(":focus").getAttribute("data-index"), "0");
  await page.keyboard.press("2");
  assert.equal((await get()).tool, "poppy");
  await page.keyboard.press("Enter");
  assert.equal((await get()).state.plants[0].type, "poppy");
  await page.keyboard.press("z");
  const beforeHelp = await get();
  await page.keyboard.press("?");
  await page.keyboard.press("3");
  assert.equal((await get()).tool, beforeHelp.tool);
  await page.keyboard.press("Escape");
  results.push(
    "Arrow/Home/Ctrl+Home/number/Enter/Z/?/Escape controls; modal suppresses shortcuts",
  );
  // Play seven complete nights via pointer against an independent expected-state calculation.
  const moves = [
    [
      ["moonbell", 1],
      ["poppy", 2],
      ["starflower", 7],
    ],
    [
      ["moonbell", 3],
      ["poppy", 8],
      ["starflower", 13],
    ],
    [
      ["moonbell", 4],
      ["poppy", 9],
      ["starflower", 14],
    ],
    [
      ["moonbell", 0],
      ["poppy", 5],
      ["starflower", 10],
    ],
    [
      ["water", 10],
      ["moonbell", 11],
      ["poppy", 15],
    ],
    [
      ["water", 7],
      ["water", 13],
      ["water", 14],
    ],
    [],
  ];
  for (let n = 1; n <= 7; n++) {
    for (const [type, i] of moves[n - 1]) await action(type, i);
    const before = (await get()).state;
    if (before.actions === 0) {
      // Deliberately activate an aria-disabled plot to verify the state guard.
      await page.locator('.seed-tool[data-tool="moonbell"]').click();
      await page.locator('.plot[data-index="19"]').click({ force: true });
      assert.equal((await get()).state.actions, 0);
      assert.deepEqual((await get()).state, before);
    }
    const expected = structuredClone(before);
    expected.plants.forEach((p, i) => {
      if (p) {
        p.growth = Math.min(
          NEED[p.type],
          p.growth + Number(LIGHT[n - 1].includes(i % 5)) + Number(p.watered),
        );
        p.watered = false;
      }
    });
    expected.night = n === 7 ? 7 : n + 1;
    expected.actions = n === 7 ? 0 : 3;
    expected.finished = n === 7;
    await end();
    assert.deepEqual((await get()).state, expected, `night${n} growth/actions`);
    assert.equal((await get()).history.length, 0);
  }
  const final = (await get()).state;
  const blooms = final.plants.filter((p) => p && p.growth === NEED[p.type]);
  const variety = new Set(blooms.map((p) => p.type)).size;
  const score =
    blooms.reduce((s, p) => s + PTS[p.type], 0) + (variety === 3 ? 30 : 0);
  assert(blooms.length >= 8);
  assert.equal(
    await page.locator("#result-dialog").evaluate((e) => e.open),
    true,
  );
  assert.equal(
    await page.locator("#result-blooms").textContent(),
    String(blooms.length),
  );
  assert.equal(
    await page.locator("#result-score").textContent(),
    String(score),
  );
  assert.match(await page.locator("#result-title").textContent(), /Look what/);
  results.push(
    `Winning seven-night playthrough: ${blooms.length} blooms, ${score} points; exact growth/model matched each night`,
  );
  await page.locator('[data-close="result-dialog"]').click();
  const finished = await s();
  await page.locator('[data-index="19"]').click({ force: true });
  assert.equal(await s(), finished);
  await page.locator("#end-night-button").click();
  assert.equal(
    await page.locator("#result-dialog").evaluate((e) => e.open),
    true,
  );
  await page.locator("#play-again").click();
  assert.equal(await s(), initial);
  assert.equal(
    await page.evaluate(() =>
      Number(localStorage.getItem("moon-garden-best-v1")),
    ),
    score,
  );
  results.push(
    "Finished garden is immutable; story reopens; replay resets garden and keeps personal best",
  );
  // Losing run must complete and accurately report missed goal.
  for (let n = 0; n < 7; n++) await end();
  assert.equal(await page.locator("#result-blooms").textContent(), "3");
  assert.match(
    await page.locator("#result-title").textContent(),
    /take practice/,
  );
  results.push(
    "Seven empty-action nights yield a correctly reported 3/8 loss, with replay available",
  );
  await page.locator("#play-again").click();
  await page.locator("#sound-button").click();
  await action("moonbell", 1);
  await page.locator("#sound-button").click();
  assert.deepEqual(errors, []);
  results.push("Sound on/off and action chimes create no JavaScript errors");
  // Malformed persistence falls back safely.
  await page.evaluate(
    (k) =>
      localStorage.setItem(
        k,
        JSON.stringify({ state: { night: 999, plants: [] } }),
      ),
    KEY,
  );
  await page.reload({ waitUntil: "networkidle" });
  assert.equal(await page.locator("#night-number").textContent(), "01");
  assert.equal(await page.locator(".plot").count(), 20);
  results.push("Malformed saved state safely falls back to a fresh board");
  await context.close();
  // localStorage denied must remain playable, without unhandled exceptions.
  const denied = await browser.newContext({ reducedMotion: "reduce" });
  await denied.addInitScript(() => {
    Storage.prototype.getItem = function () {
      throw new DOMException("Blocked", "SecurityError");
    };
    Storage.prototype.setItem = function () {
      throw new DOMException("Blocked", "SecurityError");
    };
  });
  const deniedPage = await denied.newPage();
  const deniedErrors = [];
  deniedPage.on("pageerror", (e) => deniedErrors.push(e.message));
  await deniedPage.goto(URL, { waitUntil: "networkidle" });
  await deniedPage.locator("#begin-button").click();
  await deniedPage.locator('.seed-tool[data-tool="moonbell"]').click();
  await deniedPage.locator('[data-index="1"]').click();
  assert.equal(await deniedPage.locator("#actions-count").textContent(), "2");
  assert.deepEqual(deniedErrors, []);
  results.push(
    "Blocked localStorage remains playable with no unhandled exceptions",
  );
  await denied.close();
  console.log(JSON.stringify({ passed: results, jsErrors: errors }, null, 2));
  await browser.close();
})().catch(async (e) => {
  console.error(e);
  if (browser) await browser.close();
  process.exitCode = 1;
});
