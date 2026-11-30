const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

// The portable edition embeds every font, illustration, style, and game script.
// It can be opened directly from disk or served by any static web host.
const css = read("style.css").replace(
  /url\((["']?)(assets\/fonts\/[^"')]+)\1\)/g,
  (_, quote, file) =>
    `url("data:font/woff2;base64,${fs.readFileSync(path.join(root, file)).toString("base64")}")`,
);
const js = read("app.js").replace(/<\/script/gi, "<\\/script");
const icon = Buffer.from(read("icon.svg")).toString("base64");
const licenses = ["DM-Sans-LICENSE.txt", "DM-Serif-Display-LICENSE.txt"]
  .map((file) => `${file}\n\n${read(`assets/fonts/${file}`)}`)
  .join("\n\n");
const html = read("index.html")
  .replace(
    /<link\s+rel="stylesheet"\s+href="style\.css"\s*\/?\s*>/,
    () => `<style>\n${css}\n</style>`,
  )
  .replace('href="icon.svg"', `href="data:image/svg+xml;base64,${icon}"`)
  .replace('href="./"', 'href="#page-title"')
  .replace(
    '<script src="app.js"></script>',
    () =>
      `<script>\n${js}\n</script>\n<script type="text/plain" id="font-license-notices">${licenses}</script>`,
  );
if (
  html.includes('href="style.css"') ||
  html.includes('src="app.js"') ||
  html.includes('url("assets/fonts/')
) {
  throw new Error("Portable build contains an external project asset");
}
new (require("node:vm").Script)(
  html.match(/<script>\n([\s\S]*?)<\/script>/)[1],
);
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
fs.writeFileSync(path.join(root, "dist/index.html"), html);
console.log(
  `Built dist/index.html (${Math.round(Buffer.byteLength(html) / 1024)} KB). All assets embedded; ready for offline play.`,
);
