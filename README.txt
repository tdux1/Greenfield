PEN PARKOUR v2.0 — SKETCHBOOK COURSE REBUILD

INSTALL
1. Stop the existing server.
2. Replace index.html, server.js, and package.json with these files.
3. Run: npm install
4. Run: npm start
5. Hard-refresh the browser (Ctrl+F5).

WHAT CHANGED
- Removed the minigame matchmaking, minigame rotation, minigame arena UI, and minigame server simulation.
- Rebuilt the continuous parkour route's curriculum and renamed the obstacle sections with a designed chapter identity.
- Added sketchbook-style 3D set dressing to streamed chunks: stacked notebooks, pencils, rulers, ink bottles, and paper details. Props stream and unload with their chunk.
- Added an admin `/cart` command. The spawned cart is a shared, drivable 3D vehicle.
- Walk near the cart and press E to enter. Drive with W/S and steer with A/D. Press Space to jump out.
- Improved the admin target picker so `/kick` uses a live player dropdown instead of requiring exact manual typing.
- Updated game/package version to 2.0.

ADMIN
- Press ` (Backquote) to open the admin panel.
- Authenticate using the server's ADMIN_PASSWORD environment variable.
- Commands: /cart, /fly, /kill, /kick.
- For /kick, select a connected player from the dropdown.

NOTES
- The cart has one driver at a time and synchronizes its position through the server.
- The cart is a free-roaming vehicle; it is not restricted to a minigame.
- This pass includes static syntax checks. A live multi-browser play-test and FPS measurement are still required.
