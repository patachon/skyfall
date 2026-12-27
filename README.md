# Skyfall

Run `node server.cjs` in this folder with Node.js 20 or newer. Open http://127.0.0.1:8080 in a browser. No dependency installation is needed to play.

Use the Install button when offered, or the browser's install menu. On iPhone, use Share → Add to Home Screen in Safari. The first visit must finish loading online before offline play is available. Scores and sound preferences stay in that browser.

To host on a phone-accessible site, extract the contents of Skyfall.zip to a static HTTPS host. Keep the files together. Bump the displayed version and offline cache together in version.js when updating assets.

Use the arrow keys to move, rotate and soft drop. Space drops instantly. P pauses or resumes. Tap the board to rotate. Drag sideways to move or down to lower the piece. Swipe up to drop instantly.

To run the browser checks, install Microsoft Edge, run `npm install` and then `npm test`. The checks refresh desktop.png and phone.png.
