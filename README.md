# Moon Garden

A cozy browser game about tending a garden by moonlight.

Grow eight flowers in seven quiet nights. Each night the moonlight falls on two columns of the garden, and moonlit soil grows whatever is planted there. Plant seeds, follow the moon, and spend a little water where it helps most. No timer, no accounts, no tracking, and no paid assets.

![Moon Garden: a paper-cutout night garden under a crescent moon](screenshots/desktop.png)

**Play it online:** [raffygentry.com/play/moon-garden](https://raffygentry.com/play/moon-garden/)

## How it was made

Moon Garden is one of my AI coding agent experiments. I directed the game with OpenAI Codex, which wrote the code, artwork, and tests from my prompts and reviews. I use these experiments to learn how far an agent can take a small, complete project, and where a person still has to steer: scope, design taste, accessibility, and testing.

— Raf Gentry ([raffygentry.com](https://raffygentry.com))

## Play without installing anything

1. Click the green **Code** button on this page, then **Download ZIP**.
2. Extract the ZIP.
3. Double-click **`PLAY-MOON-GARDEN.html`** to play in any modern browser.

That single file holds the whole game: code, artwork, fonts, and font licenses. It works offline.

## Run it locally

Requires Node.js 18 or newer. The game itself has **no runtime dependencies**.

```sh
git clone https://github.com/gibeontool/moon-garden.git
cd moon-garden
npm run dev
```

Open **http://localhost:3000**. To use another port: `npm run dev -- --port 8080`.

To rebuild the single-file edition, run `npm run build`. It writes `dist/index.html`, which is the same file as `PLAY-MOON-GARDEN.html`.

## How to play

- Each night gives you three actions. Plant a seed in an empty plot, or water a growing plant. Each costs one action.
- At the end of the night, plants in the two moonlit columns gain one growth. Water adds one growth anywhere and is used up that night.
- Moonbells and lunar poppies need two growth; starflowers need three. Their blooms score 10, 10, and 20 points. Blooming all three kinds earns a 30-point bonus.
- The moonlit columns move each night. Little moons mark the current columns, and the next ones are shown below the garden.
- Reach eight blooms before the seventh night ends.
- Undo restores the last action in the current night. Progress and your personal best save in your browser.

## Controls and accessibility

Pointer and touch both work. On small screens, a fixed tool dock keeps every action within reach.

Keyboard: **1–3** select seeds, **4** selects water, **arrow keys** move through plots, **Enter/Space** use a tool, **Z** undoes, **N** ends the night, **?** opens the guide, and **Escape** closes a dialog.

The board has one Tab stop with roving focus, full plot labels, polite status announcements, visible focus rings, native modal dialogs, and reduced-motion support. Sound is optional and off by default. Moonlight is shown with both color and a symbol. There is no time pressure.

## Tests

```sh
npm run check                     # syntax-check the scripts
npm ci                            # install Playwright and axe-core (dev only)
npx playwright install chromium   # only if Chromium is not installed
npm test                          # build, then run the browser suites
```

`npm test` starts its own server on port 3107 (set `TEST_PORT` to change it). Set `CHROMIUM_PATH` to use a specific Chromium binary. The suites play full winning and losing games, check keyboard, touch, and mobile layouts, and run axe-core accessibility checks. See [QA.md](QA.md) for the last full results.

## Files

- `index.html`, `style.css`, `app.js`: the complete static game.
- `server.js`: a tiny Node development server.
- `build.js`: builds the self-contained `dist/index.html`.
- `PLAY-MOON-GARDEN.html`: a prebuilt copy of that file.
- `tests/`: real-browser gameplay, accessibility, and regression checks.
- `assets/fonts/`: DM Sans and DM Serif Display, under the SIL Open Font License (license files included).

All plant illustrations, scenery, icons, the paper texture, the game design, and the synthesized sound effects were made for this project.

## License

[MIT](LICENSE) © 2026 Rafaela Gentry. You're welcome to learn from, remix, and reuse it; just keep the copyright notice. The bundled fonts keep their own SIL Open Font License.
