# Moon Garden — delivery checks

Validated in Chromium on October 23, 2026. All three independent reviews are complete: experience and accessibility; design and visual hierarchy; implementation and browser behavior. Supported findings were fixed and checked again.

## Passed

- `npm run check`: application, server, and build scripts parse.
- `npm run build`: self-contained, approximately 236 KB HTML with embedded artwork, fonts, game code, and font licenses. The build also parses its generated inline JavaScript.
- `npm test`: five real-browser suites for gameplay, touch/mobile, keyboard/focus, browser/portable behavior, and accessibility.
- Complete winning game: **16 blooms, 240 points**. A separate full keyboard-only game produced the same result.
- Complete losing game: **3 of 8 blooms**, with clear guidance and working replay.
- Exact action budgets, invalid-action rejection, once-per-night watering, growth in light/shade, undo, reload, corrupt/blocked storage, personal best, and sound controls.
- Keyboard navigation, single board Tab stop, native modal behavior, focus through night transitions, undo focus, result-dialog return, and shortcut suppression inside dialogs.
- Touch-only planting/watering/end-night play through the fixed mobile dock; selection remains synchronized when resizing.
- No horizontal overflow at **320, 390, 720, 768, 1024, 1280, 1440, and 1920 pixels**. Welcome action and board captions remain visible.
- Zero JavaScript, console, network, or HTTP errors in the final runtime smoke check.
- Zero axe-core WCAG A/AA and best-practice violations in **welcome, garden, help, mobile, and result** views. Keyboard and touch behavior were also reviewed directly.
- The portable HTML completed seven nights after the network was disabled.

## Coverage limits

Browser checks used Chromium, including touch/mobile emulation. Safari and Firefox were not run. Automated accessibility checks complement the interaction reviews; they do not establish universal assistive-technology compatibility.

This managed browser blocks `file://` navigation, so the portable edition was validated by serving its single HTML file over HTTP and then disabling the network. Its direct-from-disk launch was not verified in this managed browser. The normal development URL works here.

## Review images

- [Fresh garden](screenshots/desktop.png)
- [Mobile game and tool dock](screenshots/mobile.png)
- [Garden in bloom](screenshots/garden-in-bloom.png)
- [Dawn result](screenshots/result.png)
- [Welcome](screenshots/welcome.png)
