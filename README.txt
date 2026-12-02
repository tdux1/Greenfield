PEN PARKOUR v2.2 — ENDLESS MODULAR OBBY

INSTALL
1. Stop the existing server.
2. Replace index.html, server.js, and package.json with these files.
3. Run: npm install
4. Run: npm start
5. Hard-refresh the browser (Ctrl+F5).

COURSE GENERATOR
- Rebuilt the course as a library of small reusable obstacle modules instead of a fixed repeated level order.
- Modules include short gap jumps, offset steps, narrow beams, short wall-hop panels, moving platforms, fading platforms, scaffold climbs, spiral towers, rooftops and glass bridges.
- Each module has an entry and exit landing. The generator fuses modules at those anchors, then randomly turns the next module left, right or straight to create a winding route.
- Every room uses the same world seed, so co-op players receive the same generated course.
- Streaming now measures 3D distance to chunk bounds instead of assuming the course always travels along the Z axis.
- The generator checks recently built chunk bounds for excessive overlap and substitutes a compact connector module when a collision is detected.
- Checkpoint landings are shifted away from overlapping platforms where needed.
- Large decorative climb walls are no longer marked as wall-hop surfaces. Short, separated wall-hop panels preserve the intended wall-hop mechanic without creating an easy climb-to-skip shortcut.
- Existing movement, ladders, ziplines, glass bridge, moving/fading platforms and personal checkpoints are retained.

CO-OP
- The course seed is shared by the room, keeping module order and turns synchronized.
- Glass break events remain shared and persist when chunks stream back in.

CART
- Admin `/cart` spawns the existing cart visual.
- Walk near it and press E to enter. W/S accelerate and reverse, A/D steer, Space exits.

ADMIN
- Press ` (Backquote) to open the admin panel.
- Authenticate using the server's ADMIN_PASSWORD environment variable.
- Commands: /cart, /fly, /kill, /kick.
- For /kick, select a connected player from the live player picker.

VALIDATION
- JavaScript syntax checks pass for the client and server scripts.
- This environment cannot run a live two-player browser test or measure gameplay FPS. Please test generated turns, checkpoint landings, wall-hop panels and chunk streaming with two clients before publishing.
