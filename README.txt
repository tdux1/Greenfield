PEN PARKOUR v1.48 — INTEGRATED MINIGAMES

This update uses the original Pen Parkour scene, articulated runner character, camera, and render loop. Minigames no longer create a separate Three.js game or replacement avatars.

Install: replace index.html, server.js, and package.json in your existing project folder. Run npm install, then npm start. Open http://localhost:8000 in multiple browser windows to test multiplayer.

Minigames: Cart Downhill, Rising Danger, Falling Tiles, Sumo. The shared lobby uses the existing player character and starts a random minigame after 30 seconds.

Note: JavaScript syntax checks are performed, but live multiplayer still needs to be tested on your server with npm install.
