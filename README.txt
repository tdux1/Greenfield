PEN PARKOUR — MULTIPLAYER PARKOUR + PVP ROOMS

Requirements:
- Node.js 18 or newer

START:
1. Extract this folder.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

ONLINE:
Deploy the whole folder to a Node.js host that supports WebSockets. Set the start command to `npm start` and use the port supplied by the host. Share the HTTPS URL.

ROOMS:
- Open PVP ROOMS.
- Choose Co-op Parkour or PVP Arena.
- Create a room; friends join from the room list.
- The host starts when at least two players are in the room.
- Co-op Parkour players run the same deterministic course and can see one another moving.
- Co-op Parkour has one life: no passive health regeneration. If health reaches zero or the player falls off the course, they are returned to the menu and removed from the run.
- PVP Arena retains its separate arena combat, kill and death counters.
- Press M to leave a room and return to the menu.

NOTES:
- Parkour course segments use deterministic per-segment generation so runners who advance at different speeds still load matching course geometry.
- Multiplayer player movement is relayed by the server; parkour physics and course collision remain client-simulated.
