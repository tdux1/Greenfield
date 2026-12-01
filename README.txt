PEN PARKOUR v1.51 — CLEAN MINIGAME SYSTEM

This update rebuilds the minigame flow around the ORIGINAL Pen Parkour player.
It does not create a second character controller, camera, renderer, or movement system.

INSTALL
1. Stop your current Node server.
2. Replace index.html, server.js, and package.json with these files.
3. In the project folder, run: npm install
4. Start the server: npm start
5. Open the game in two or more browser windows/devices and connect to the same server.
6. Choose Minigames from the main menu.

HOW THE ROTATION WORKS
- Players enter one shared minigame lobby.
- At least 2 players are required to start.
- Lobby countdown: 15 seconds.
- A random minigame is selected (the same game will not repeat immediately).
- Intro countdown: 2.5 seconds.
- Each minigame round lasts 15 seconds.
- Results: 4 seconds, then the next 15-second lobby countdown begins.
- Up to 8 players can join a lobby.

MINIGAMES
- Cart Downhill: race down the track, dodge rocks, reach the finish.
- Rising Danger: climb the parkour platforms as the hazard rises.
- Falling Tiles: tiles collapse 0.7 seconds after first contact.
- Sumo: stay inside the ring; press F to push a nearby runner you are facing.

CONTROLS
Uses the original Pen Parkour controls and camera:
- WASD: move
- Mouse: look / rotate camera (click the 3D world or Capture mouse)
- Space: jump
- Shift: sprint
- C: slide
- E: interact with existing traversal objects where available
- F: push in Sumo only
- V: switch camera distance

NOTES
- Multiplayer player positions use the normal Pen Parkour state-sync message.
- Minigame maps temporarily replace the course collision set, then restore it on Leave.
- The server controls round phases, scoring, tile collapse, rising hazard, ring elimination, and Sumo push validation.
- The existing player model, animation, physics, camera, and renderer remain in use.

TEST STATUS
JavaScript syntax checks are included in the release validation. A live multi-browser test still needs to be run on your Node server after installing dependencies.
