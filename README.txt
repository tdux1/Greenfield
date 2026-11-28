PEN PARKOUR — MULTIPLAYER SETUP

Requirements:
- Node.js 18 or newer
- Internet connection for the first dependency install

START:
1. Extract this folder.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000 in your browser.

PLAY WITH FRIENDS ON THE SAME WI-FI:
- Find the host computer's local IPv4 address (for example, 192.168.1.25).
- Friends open http://192.168.1.25:8000
- Allow Node.js through the computer firewall if prompted.

PLAY OVER THE INTERNET:
- Deploy this folder to a Node.js host that supports WebSockets (for example, a VPS or a Node hosting service).
- Set PORT to the port provided by the host.
- Share the HTTPS address with friends. WebSocket connections automatically use WSS on HTTPS.

FEATURES:
- Up to 20 players in one room.
- Shared deterministic parkour course.
- Live player movement, facing, sliding, zipline and climbing visuals.
- Player names above characters.

NOTE:
This is the first multiplayer pass: players can see and race each other. Enemy AI, damage, weapon hits,
checkpoints and procedural obstacle interactions are still simulated locally on each player's client.
The server relays player movement; it does not run authoritative game physics.
