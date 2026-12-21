# Greenfield v5.5.7 — Player Rig & First-Person Arm Fix

## Included
- `index.html`, `server.js`, `package.json`
- `assets/player/Player.fbx`
- `assets/player/Walking.fbx`
- `assets/player/Fast Run.fbx`
- `assets/skins/alex.webp`, `assets/skins/steve.webp`

## Fixes
- Corrected first-person arm face-to-UV ordering and arm orientation.
- Preserved the FBX model's own local transform and feet offset inside a world-space wrapper.
- Removed per-frame bounding-box repositioning that could move the model vertically every frame.
- Retargeted Mixamo walk/run clips to the supplied compact `Root/Spine/Head/LArm/RArm/LLeg/RLeg` rig using rest-pose quaternion correction.
- Switched walk/run actions only when movement state changes and set them to loop, avoiding repeated restarts.
- Stopped applying the Minecraft 64x64 skin atlas to the FBX's unrelated UV layout; that operation caused black/garbled materials. The FBX's authored materials are preserved. The Minecraft skin atlas is mapped to the first-person arms.

## Important texture compatibility note
The supplied `Player.fbx` is a human/suit model with its own mesh UV layout (hair/body/suit/shoes/eyes), not a Minecraft 64x64 skin-UV humanoid. A Minecraft skin image cannot correctly texture the full FBX body without re-unwrapping/re-authoring the model UVs. This update prevents the incorrect black/garbled result rather than pretending the atlas fits. First-person arms use the Minecraft skin UV regions.

## Deploy
Replace the existing repository files while preserving the `assets/player` and `assets/skins` folders, then commit and push. The server serves `.fbx`, `.webp`, and `.png` assets from `/assets/`.
