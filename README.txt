GREENFIELD GLOBAL WORLD v3.0

OVERVIEW
- One always-running global multiplayer world. Every connection joins automatically.
- No solo mode, no co-op room browser, no room creation, no host/start flow.
- The previous parkour chunk/level generator is no longer started or streamed.
- A wide 1,800 x 1,800 grass field uses a soft green hand-drawn grass texture.
- Player movement, character customization, global chat, admin tools and the drivable cart are retained.
- Players spawn in a loose expanding ring so new arrivals do not stack on top of each other.

INSTALL
1. Stop the old server.
2. Replace index.html, server.js and package.json with these files.
3. Run: npm install
4. Run: npm start
5. Open the server URL and hard-refresh with Ctrl+F5.

MULTIPLAYER
- Each WebSocket connection is automatically added to the same Global World.
- Player state, join/leave, chat, push interactions and cart state are shared globally.
- There is no room capacity or room owner.
- The server currently runs one process/in-memory world. For multiple server instances or very large populations, a shared state service and spatial interest management will be needed.

CONTROLS
- WASD: move; Space: jump; Shift: sprint; C: slide; V: camera; G: dance.
- E: enter/exit nearby cart; F: push a nearby player; /: global chat; M: world menu.

ADMIN
- Press ` (Backquote) to open the admin console.
- Set ADMIN_PASSWORD in the server environment.
- Commands: /cart, /fly, /kill, /kick.

VALIDATION
- Client inline JavaScript and server JavaScript pass Node syntax checks.
- A live browser/multi-client test was not available in this environment.
