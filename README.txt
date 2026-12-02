PEN PARKOUR v2.1 — AUTHORED PARKOUR COURSE

INSTALL
1. Stop the existing server.
2. Replace index.html, server.js, and package.json with these files.
3. Run: npm install
4. Run: npm start
5. Hard-refresh the browser (Ctrl+F5).

COURSE REBUILD
- Removed the previous floating set-dressing pass. New course chunks use connected architecture: retaining walls, scaffold frames, columns, cross-braces, parapets, rooftop structures, and a central tower.
- Replaced the old chunk rotation with an authored progression: Lower Courtyard, Short Gap Run, Scaffold Ascent, Rooftop Traverse, Glass Walkway, The Stone Spire, Suspended Platforms, and Upper Tower.
- Early sections use fewer, wider jumps. Later sections use longer vertical climbs and tighter switchback landings.
- Reuses the existing movement systems: ladder climbing, wall climbing, zipline traversal, moving platforms, checkpoints, and the glass bridge.
- Glass bridge lanes have a wider centre gap so players cannot walk down the middle as a shortcut.
- Broken glass is room-authoritative and replicated to co-op players. Late-loaded chunks also retain already-broken pane state.

CART
- Admin `/cart` spawns the same cart visual.
- Walk near it and press E to enter. W/S accelerate and reverse, A/D steer, Space exits.
- Cart motion now has acceleration, coasting, steering, wheel-ground sampling, and step-up handling for low obstacles/platforms.
- The driver sends bounded position updates; the server validates movement and broadcasts one shared cart state and seated-player pose.

GRAPHICS AND AUDIO
- Added architectural 3D forms that are physically rooted in the environment rather than detached floating props.
- Added a coordinated palette for each course area while retaining the sketchbook outline treatment.
- Added synthesized footsteps, glass cracking, and a low cart motor sound. Existing checkpoint and impact sounds remain.

ADMIN
- Press ` (Backquote) to open the admin panel.
- Authenticate using the server's ADMIN_PASSWORD environment variable.
- Commands: /cart, /fly, /kill, /kick.
- For /kick, select a connected player from the live player picker.

VALIDATION
- JavaScript syntax checks pass for server.js and the main client script.
- A live browser/multiplayer play-test and FPS measurement could not be run in this environment (the `ws` dependency is not installed here). Please test cart climbing on actual course geometry and glass synchronization with two browser clients before publishing.
