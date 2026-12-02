PEN PARKOUR v1.55 — CART RIDING + THREE-LEVEL FALLING TILES

This update improves two current minigames while preserving the original Pen Parkour controller, camera, movement, physics, player rigs and multiplayer sync.

INSTALL
1. Stop your current Node server.
2. Replace index.html, server.js, and package.json with these files.
3. Run: npm install
4. Start: npm start
5. Test with at least two browser windows/devices.

CART DOWNHILL
- The cart is a rideable vehicle with the player seated inside it, not a decorative object below a standing runner.
- The existing player rig switches to a seated pose in both local and remote views.
- Cart follows the authoritative player position; wheels animate from movement.
- Existing steering/braking/boost controls and original movement/camera system are retained.

FALLING TILES
- Rebuilt as three vertically stacked floors.
- Each tile is substantially larger than before.
- Touching a tile triggers its collapse immediately, with a short visual drop cue.
- The player falls through to the next floor; the objective is to be the last survivor.
- Tile state and elimination are server-authoritative. The round lasts up to 45 seconds.

OTHER MINIGAMES
- Rising Danger and Sumo retain their existing gameplay.

CONTROLS
- WASD: move / steer
- Mouse: look / rotate camera
- Space: jump
- Shift: sprint / cart boost
- S: cart brake
- A/D: cart steering
- F: Sumo push
- V: switch camera distance

PERFORMANCE / COMPATIBILITY
- Reuses the original player and remote-player rigs; no second controller, camera, or renderer is created.
- Falling tile visuals and collision updates are throttled.
- Uses a fixed 6x6 grid per floor (108 tile meshes total), reused for every player view.

VALIDATION
- Node syntax check passed for server.js.
- Node syntax check passed for inline JavaScript in index.html.
- ZIP integrity check passed.
- Live multiplayer and measured FPS still require testing on the deployed server with multiple devices.
