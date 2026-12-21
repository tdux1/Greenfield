# Greenfield v5.5.5 — Player rig and skin fixes

Upload the contents of this folder to the root of your existing GitHub repository. Keep the `assets/player` and `assets/skins` folders intact.

This update fixes the FBX normalization being overwritten, aligns the animated model to the feet plane, matches animation tracks against the actual rig bone names, applies skin textures to skinned meshes without alpha-blending the base body, and adds first-person arms using the correct Minecraft 64×64 arm UV regions. It also serves model/skin assets from the Node server.

Run with `npm install` then `npm start`.
