PEN PARKOUR — VERSION 1.03

CONTROLS
WASD: Move
Space: Jump / wall hop
Shift: Sprint
C: Slide / crouch
E: Grab zipline
F: Push a nearby runner in a live co-op room (5-second cooldown)
Mouse wheel: Smoothly zoom between first-person and third-person
M: Leave session / return to menu

VERSION 1.03 CHANGES
- Restored the original thin sketch-style fake hands instead of the bulky glove redesign.
- Attached the fake hands to the local player's articulated arm bones; they move with the body.
- Other players see the same sketch-style hands attached to their animated avatar arms.
- Restored mouse-wheel camera zoom with smooth camera movement and a third-person view.
- The player body stays locked to the actual movement position; only the camera eases between zoom distances.
- Kept the existing co-op room, push cooldown, and shared parkour systems.

RUN LOCALLY
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

For online multiplayer, deploy this folder to a Node.js host that supports WebSockets.
