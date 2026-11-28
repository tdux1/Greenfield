Pen Parkour v1.13

Files:
- index.html: complete browser game client
- server.js: multiplayer WebSocket server
- package.json: Node.js project metadata

Run locally:
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open the local URL printed by the server.

v1.13 first-person hand refinement:
- Replaced the separate straight finger cylinders with one sculpted, rounded hand silhouette.
- Four short fingers now have distinct rounded tips and natural spacing; the thumb angles outward.
- Added subtle palm creases in the sketchbook ink style.
- Connected the forearm to the top of the palm with a narrower wrist.
- Kept first-person movement animation, camera controls, parkour physics, multiplayer protocol, and the existing no-water/no-magma course.

The game uses the existing Three.js CDN setup and WebSocket multiplayer protocol.
