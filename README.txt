PEN PARKOUR — CO-OP ONLY / COMBAT REMOVED

PvP, swords, guns, ammunition, enemy NPCs, enemy AI, and combat networking have been disabled. Cooperative parkour rooms and traversal mechanics remain.

PEN PARKOUR — CO-OP ONLY / COMBAT REMOVED

PvP, swords, guns, ammunition, enemy NPCs, enemy AI, and combat networking have been disabled. Cooperative parkour rooms and traversal mechanics remain.

PEN PARKOUR — CO-OP ONLY / COMBAT REMOVED

PvP, swords, guns, ammunition, enemy NPCs, enemy AI, and combat networking have been disabled. Cooperative parkour rooms and traversal mechanics remain.

PEN PARKOUR — CO-OP ONLY / COMBAT REMOVED

PvP, swords, guns, ammunition, enemy NPCs, enemy AI, and combat networking have been disabled. Cooperative parkour rooms and traversal mechanics remain.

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
- Co-op Parkour has one life: no passive health regeneration. If health reaches zero or the player falls off the course, that runner becomes a spectator and stays in the room; press M to leave.
- PVP Arena retains its separate arena combat, kill and death counters.
- Press M to leave a room and return to the menu.

NOTES:
- Parkour course segments use deterministic per-segment generation so runners who advance at different speeds still load matching course geometry.
- Multiplayer player movement is relayed by the server; parkour physics and course collision remain client-simulated.


LATEST MULTIPLAYER UPDATE
- Rebuilt menu: blank/background clicks do not start or join anything. Use the visible Solo, Multiplayer, JOIN, Create room, Start match, and Enter match buttons.
- PVP Arena includes the parkour traversal course: sprinting, jumping, wall hops, wall climbing, sliding, ladders, ziplines, launch pads, and moving platforms. Falling in PVP returns you to your arena spawn.
- Remote players now receive velocity, grounded/airborne, slide, climb, zipline, weapon, and attack state so other players can see run/jump/slide/climb/zip/attack poses and the selected tool. State updates are scoped to the same room.
- Match timer starts from the server's match-start timestamp and displays elapsed time in minutes:seconds.
- Leaving a co-op run removes only that runner; remaining runners can continue.

After replacing files, commit and push to GitHub so Render redeploys. Restart/redeploy the server after updating server.js.


Shared multiplayer world update
- The room server issues one world seed and match start timestamp to every player. Each client builds the same deterministic course/arena from that seed.
- Moving platforms use the shared match clock, so their motion stays in sync.
- The server owns enemy health, AI state, movement, targeting, attacks, and the shared match clock. No host/client frame loop controls enemy simulation.
- Each client renders enemies locally and smoothly interpolates the latest server snapshots, so network updates do not look like teleporting.
- Clients only register deterministic enemy spawn locations; they cannot overwrite live enemy state.
- NPC damage is routed by the server to the targeted live player.
- If a host leaves, another player becomes room owner; the world simulation continues independently of that owner.


SHARED WORLD SIMULATION UPDATE
- Enemy movement, chasing, attacks, and health are simulated by the multiplayer server on a fixed 50 ms tick.
- The server broadcasts shared enemy state independently of the room owner player's frame rate or tab focus.
- Every runner can report newly discovered deterministic course enemies; the server retains and simulates their shared state.
- Moving platforms use the server-synchronized match clock, so they do not depend on the host player's animation loop.
- Player movement and locally generated deterministic course geometry are still client-side; this update specifically removes the room owner as the authority for ongoing enemy/world timing.


ROOM / DEATH FIXES
- Room creation is guarded against duplicate clicks and server-side duplicate room creation.
- Joining a room is rejected cleanly if it is full, already started, or the player is already in another room.
- Waiting rooms are removed when empty; a match room closes after all runners have become spectators for 60 seconds.
- A co-op death no longer disconnects the runner or removes them from the room. The runner stays as a spectator.
- Press M to leave the match explicitly. Leaving does not end the match for other players.
- Enemy interpolation and world snapshots continue rendering even when the local player is not actively moving.


LEVEL FAIRNESS / MOVEMENT UPDATE
- Removed the per-level environment palette changes; the sketchbook world now keeps one consistent look. Level counter/progression remains.
- Reworked random course selection to exclude the non-climbable tower and narrow weave obstacles.
- Reduced gap width/height variation, widened bridges and stairs, reduced stair rise, and shortened the climbable chimney to fit the stamina system.
- Added coyote time (0.15 s) and jump buffering (0.12 s).
- Added slide-jump with retained forward momentum.
