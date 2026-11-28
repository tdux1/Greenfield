PEN PARKOUR — CO-OP PARKOUR EDITION

This build keeps the parkour movement and cooperative multiplayer rooms. PvP, sword and gun controls, enemy NPCs, enemy AI, ammunition, and combat networking are disabled.

NEW IN THIS BUILD
- Ten themed progression levels, changing course visuals every six segments.
- New obstacle patterns: stair climbs, weaving barriers, narrow bridges, and tower climbs.
- Difficulty ramps progressively as the run advances.
- Leaving a room now releases your room membership and re-enables Create Room.
- Finishing a co-op run also releases your room membership, so you can host or join another room.
- Host transfer is preserved when the room owner leaves; empty rooms are cleaned up.

REQUIREMENTS
- Node.js 18 or newer

START LOCALLY
1. Extract the ZIP.
2. Open a terminal in the extracted `pen-parkour-update` folder.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:8000`.

ONLINE DEPLOYMENT
Deploy the entire folder to a Node.js host that supports WebSockets. Use `npm start` as the start command and the host-provided port. Share the HTTPS game URL.

MULTIPLAYER
1. Open CO-OP ROOMS.
2. Create a room or join one from the room list.
3. Invite a friend to join the same room.
4. The host can start once at least two players are in the room.
5. Use Leave Room or press M during a match to leave. You can then create another room.

ROOMS SUPPORT UP TO 8 PLAYERS.
