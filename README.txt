PEN PARKOUR v1.53 — MINIGAME GAMEPLAY & PERFORMANCE PASS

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


VERSION 1.52 — MINIGAME REWORK
- Rebuilt the minigame HUD with a cleaner lobby, phase labels, player status and progress bar.
- Joining and every round transition now teleports players using server-authoritative spawn positions.
- Multiplayer runner states are synchronized into the shared minigame map.
- Minigame maps are removed and original parkour collision/world objects restored when leaving.
- Preserves the original Pen Parkour player controller, camera, movement and character rigs.
- Minigames require 2+ players; 15-second lobby and 15-second rounds.


VERSION 1.53 — GAMEPLAY, MAPS, EFFECTS & FPS
- Cart Downhill now has a visible low-poly wooden cart with rotating wheels for each runner, an auto-roll downhill pace, A/D steering, S braking, and Shift boost.
- Cart route has clearer track shoulders, gates, lane marks, and a more readable finish arch.
- Rising Danger starts below the floor instead of eliminating players on spawn; the hazard rises from below the start to the upper route over the round.
- Rising Danger platforms now have clearer visual accents and warning markers.
- Falling Tiles uses warning colour pulses before collapse; tile visual/collision updates are throttled instead of running every animation frame.
- Sumo arena has a rounder visual platform, boundary posts, centre markings, and a push-impact ring effect.
- Countdown numbers pop on each second; HUD text updates only when its value changes and progress painting is throttled.
- Mobile minigame panels disable expensive backdrop blur.
- Preserves the original Pen Parkour player, animation, camera, physics, multiplayer state sync, and room flow.

RELEASE CHECKS
- Node syntax check: server.js.
- Node syntax check: inline JavaScript in index.html.
- ZIP integrity check.
- Live multiplayer/FPS testing must still be performed on the deployed server with multiple players and target devices.
