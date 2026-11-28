PEN PARKOUR — VERSION 1.07

CONTROLS
WASD: Move
Space: Jump / wall hop
Shift: Sprint
C: Slide / crouch
E: Grab zipline
F: Push a nearby runner in a live co-op room (5-second cooldown)
Mouse wheel: Smoothly zoom between first-person and third-person
M: Leave session / return to menu

VERSION 1.07 CHANGES
- Reworked the original thin sketch-style first-person fake hands into a compact overhead zipline grip pose.
- Kept the open-hand, run sway, climb reach, and weapon transitions.
- Bent the avatar arms and adjusted the torso/leg pose for a more natural zipline hang.
- Applied the matching zipline arm and body pose to remote multiplayer avatars.
- Removed camera positional lag: the camera stays anchored to the player transform while rotation and zoom remain smoothly interpolated. This prevents the body appearing to move ahead of the camera.
- Removed frame-by-frame random camera jitter; retained controlled movement wobble.
- Kept the existing co-op room, push cooldown, and shared parkour systems.

RUN LOCALLY
1. Install Node.js 18 or newer.
2. Open a terminal in this folder.
3. Run: npm install
4. Run: npm start
5. Open http://localhost:8000

For online multiplayer, deploy this folder to a Node.js host that supports WebSockets.

Version 1.08: real avatar arms use body-driven swing, subtle idle/wrist motion, and alternating climb motion. Relaxed open hands are more clearly separated; grip pose is used only for climbing/zipline. First-person keeps the original camera-viewmodel hands.


Version 1.08: relaxed open hands, subtle idle arm and wrist movement, and matching remote-player motion to make the avatar feel less rigid.

Version 1.08: fixed third-person zoom so it skips the awkward 0.9m close-up (scroll from first-person to 2.7m, then zoom normally); slightly slimmer avatar arms. Restored the simpler v1.06 hand/idle behavior.
