PEN PARKOUR — MULTIPLAYER UPDATE

Files:
- index.html: game client
- server.js: HTTP + WebSocket multiplayer server and 1v1 tag-arena matchmaking
- package.json: server dependency and start command

Local run:
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Visit http://localhost:8000

Render:
- Build Command: npm install
- Start Command: npm start
- Keep the existing Web Service and URL. Push/commit these updated files to GitHub; Render can redeploy the latest commit.

Modes:
- PARKOUR: existing endless sketchbook course.
- PVP ARENA: two players queue; when a second player joins, both enter a wide arena. Left click performs a non-weapon tag attempt. The server checks distance, facing and cooldown, then awards a point and respawns the tagged player. Press M to return to the menu.

Multiplayer:
- Remote runner positions are relayed by the server.
- Remote arms and legs animate while moving.
- PVP score and tag validation run on the server.
- Free hosting may sleep when idle; the first connection can take time to wake.
