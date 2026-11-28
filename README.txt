PEN PARKOUR — VERSION 1.02

CONTROLS
WASD: Move
Space: Jump / wall hop
Shift: Sprint
C: Slide / crouch
E: Grab zipline
F: Push a nearby runner in a live co-op room (5-second cooldown)
Camera: Fixed first-person view
M: Leave session / return to menu

VERSION 1.02 CHANGES
- Version 1.02 shown in the menu, HUD, server log and package metadata.
- Added server-validated player push in co-op rooms. Pushes apply a strong knockback and have a 5-second per-player cooldown.
- Added an articulated full-body runner with head, torso, arms, hands and animated legs/arms.
- Removed camera zoom; gameplay stays in first-person.
- First-person gloves are attached to the actual player body, not a separate camera viewmodel.
- Multiplayer avatars render matching detailed gloves on their own animated arms.
- Kept the original sketchbook environment consistent; no per-level environment color themes.
- Retained the fairer obstacle pool from the previous build.

RUN LOCALLY
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

For online multiplayer, deploy this folder to a Node.js host that supports WebSockets.

