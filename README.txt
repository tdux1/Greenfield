Pen Parkour v1.50 - integrated multiplayer minigames

This update keeps the original Pen Parkour player, movement, camera, animations, and multiplayer character sync. The minigame UI is only an overlay; the original game renderer and pointer-lock camera remain active.

Rules:
- Join the shared lobby. At least 2 players are required to start a round.
- A random minigame is selected every 30-second lobby cycle.
- Each minigame round lasts 15 seconds (after the 3-second intro).
- Games: Cart Downhill, Rising Danger, Falling Tiles, and Sumo.

Controls: use the same parkour controls (WASD, mouse camera, Space jump, Shift sprint, C slide). Press F to push in Sumo. Use the Capture mouse button in the minigame top bar to recapture the mouse if it is unlocked.

Install: replace index.html, server.js, and package.json; run npm install, then npm start.
