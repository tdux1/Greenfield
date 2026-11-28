PEN PARKOUR — ONLINE MULTIPLAYER + ROOM-BASED ARENA

Requirements:
- Node.js 18 or newer

RUN LOCALLY:
1. Extract this folder.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

DEPLOY:
- Upload the contents of this folder to your existing Node.js host.
- Keep package.json and package-lock.json if your host already uses them.
- The host must support persistent WebSocket connections.

PARKOUR:
- Existing parkour movement and local game systems are retained.
- Connected players can see one another moving.

ARENA ROOMS:
- Open PVP ROOMS from the menu.
- Create a room, choose Sketch Yard, Neon Plaza, or Rooftop Grid, then wait for players.
- Other players can join from the room list.
- The room owner starts the match; at least two players are required.
- All players in a room receive the same selected map.
- Use 1 / 2 to switch between the close-range pen blade and long-range ink blaster.
- Click to attack. M leaves the room and returns to the menu.

NOTES:
- Arena scoring and hit validation run on the server. Arena attacks use stylized, fictional game effects.
- This is an initial room-based arena implementation, not a ranked matchmaking system.
