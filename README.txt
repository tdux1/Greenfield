PEN PARKOUR — VERSION 1.04

CONTROLS
WASD: Move
Space: Jump / wall hop
Shift: Sprint
C: Slide / crouch
E: Grab zipline
F: Push a nearby runner in a live co-op room (5-second cooldown)
Mouse wheel: Smoothly zoom between first-person and third-person
M: Leave session / return to menu

VERSION 1.04 CHANGES
- Restored the original camera-facing sketch-style fake hands in first person.
- Hands aim with the camera; individual fingers and thumb remain visible.
- Kept matching hands attached to the actual articulated player arms for third-person and multiplayer views.
- Synced camera pitch and body arm aim to other players.
- Added alternating climbing reach, closed gripping hands, and raised zipline poses that look like they hold the rope.
- Restored run sway, slide pose, camera wobble, and body wobble while preserving smooth camera zoom.
- Other players see the same traversal and grip animations.
- Kept the existing co-op room, push cooldown, and shared parkour systems.

RUN LOCALLY
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

For online multiplayer, deploy this folder to a Node.js host that supports WebSockets.
