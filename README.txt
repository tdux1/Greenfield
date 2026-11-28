Pen Parkour v1.11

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

v1.11 player rebuild:
- Replaced the old duplicated local/remote stick figures with one shared articulated rig.
- Separate pelvis, abdomen, chest, shoulders, upper arms, elbows, forearms, wrists, hips, thighs, knees, shins, ankles and shoes.
- Cleaner tapered pen-style joints and limbs, with the red-ring head identity retained.
- First-person camera hands remain separate and retain their small fingers; the real avatar head and arms hide in first-person.
- Dynamic state poses: idle breathing, walk/run/sprint gait, arm counter-swing, elbow flex, jumping/falling, landing compression, sliding, climbing and overhead zipline grip.
- Soft contact shadow follows jumps and landing height to anchor the character to the level.
- Remote players use the same body proportions and matching parkour animation states.

The game uses the existing Three.js CDN setup and WebSocket multiplayer protocol.
