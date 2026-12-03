Greenfield Global v4.2 — Minecraft-style update

What changed
- Textured blocks: terrain now uses pixel textures cut from your atlas (embedded in index.html, no extra files).
  Grass (top/side/bottom), dirt, stone, sand, log (ring top + bark side), leaves, cobblestone, planks, bricks.
- Smooth ambient-occlusion shading on block corners, deterministic trees (same on every client), blocky sky/fog.
- Break/place fixed: the old mesh raycast rounded the vertical position wrong and picked the wrong block. It now uses an
  exact voxel ray from the player's eye (reach 5). Placement is refused inside the player's body; the server mirrors that check.
- Collision fixed: voxel columns were offset half a block and trees/overhangs were not solid. Solid spans are now used.
- Controls: Left click breaks, Right click places (hold to repeat), 1-9 or scroll wheel selects a block, Shift+scroll = camera zoom.
  Hotbar with block icons, black selection outline, break particles, simple sounds, held block in first person.
- Pen/sketch style removed: paper background, doodle backdrop, wobbly outlines, hand-drawn UI and fonts, stick-figure avatar.
  Players are now blocky characters (shirt/pants colours replace the old body/ring colours).
- Server: block ids 0-9 accepted, body-overlap check matches the client.

Run: npm install && npm start, then hard refresh (Ctrl+F5).
Replace index.html, server.js, package.json.

Validation: client and server JavaScript syntax checked; voxel ray, surface, collision, trees and place/break logic unit-tested in Node.
A live WebGL browser session was not run here, so please check visuals (especially the first-person hand position) in a browser.
