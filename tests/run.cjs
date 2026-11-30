const { spawn } = require("node:child_process");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const port = process.env.TEST_PORT || "3107";
const url = `http://127.0.0.1:${port}`;
let server;

async function run(name) {
  console.log(`\nChecking ${name}…`);
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(__dirname, `${name}.cjs`)],
      {
        cwd: root,
        env: { ...process.env, MOON_TEST_URL: url },
        stdio: "inherit",
      },
    );
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${name} exited ${code}`)),
    );
  });
}

(async () => {
  server = spawn(process.execPath, ["server.js", "--port", port], {
    cwd: root,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.once("error", reject);
    server.once("exit", (code) =>
      reject(new Error(`Test server exited ${code}`)),
    );
  });
  assert.equal((await fetch(url)).status, 200);
  for (const suite of [
    "gameplay",
    "mobile",
    "focus",
    "browser",
    "accessibility",
  ])
    await run(suite);
  console.log("\nAll Moon Garden browser checks passed.");
})()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => server?.kill());
