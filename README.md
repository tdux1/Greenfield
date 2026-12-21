# Greenfield v5.6.1 — Advanced Player Animation Rig

This update keeps the Minecraft-compatible 64×64 skin mesh and restores the supplied detailed FBX animation system as its animation source. The FBX model is loaded for its rest-pose skeleton; the visible player remains block-built so Alex, Steve, and uploaded Minecraft skins keep their correct UV layout.

## Player rig
- Added articulated pelvis, three spine joints, neck/head, clavicles, upper arms, forearms, wrists, thighs, calves, feet, toes, and finger joints.
- Retargets matching animation tracks from `Walking.fbx` and `Fast Run.fbx` onto all compatible target joints, rather than mapping only a few Steve-style bones.
- Converts rotations relative to source/target rest poses; filters horizontal root motion so animations do not drag the player away from the physics controller.
- Smoothly blends walking and running based on actual movement speed and adjusts playback cadence dynamically.
- Keeps a procedural fallback if FBX loading fails.
- Held items are attached to wrist/hand joints, not the old full-arm pivot.

## Files
- `index.html`
- `server.js`
- `package.json`
- `assets/player/Player.fbx`
- `assets/player/Walking.fbx`
- `assets/player/Fast Run.fbx`
- `assets/skins/alex.webp`
- `assets/skins/steve.webp`

The page loads Three.js r128, fflate, and the matching r128 FBXLoader from their CDN URLs. Keep the `assets` directory structure intact when pushing to GitHub.

## Deploy
Replace the project files while preserving the folder layout, commit, push to GitHub, and wait for Render to redeploy. The JavaScript syntax was checked locally; final visual alignment and animation retarget quality must still be confirmed in the deployed browser.


## v5.6.3 back-view / skin seam corrections
- Corrected the avatar visual rig's local forward axis without changing physics yaw. The back third-person camera now sees the back-of-head and back-shirt UV faces.
- Extended the torso to overlap the upper-leg geometry slightly, eliminating the terrain-colored waist gap while retaining the standard 64x64 torso back/front UV rectangles.
- Increased avatar proportions slightly and added a subtle shoulder offset / longer back-camera range for clearer third-person framing.


## v5.6.3 animation and lighting update
- Player skin uses physically lit rough materials and follows the world day/night light cycle.
- FBX animation retargeting transfers local joint deltas only to shoulders, arms, wrists, thighs, knees, ankles and toes. Root/pelvis/spine tracks are filtered to stop whole-body wobble.
- Walk/run actions crossfade continuously based on movement speed; procedural fallback articulates elbows, knees and feet independently.
- Shoulder spacing and hip spacing are widened slightly; separate foot/toe geometry is attached to ankle joints.
