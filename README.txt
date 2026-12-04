Greenfield v5.0 - Minecraft-style rewrite

Run:  npm install && npm start   (then open http://localhost:8000, hard refresh with Ctrl+F5)
Files: index.html (whole game, textures embedded), server.js, package.json. Replace all three.

NEW
- Rewritten player and camera. Collision is swept in short sub-steps, so you can no longer jump or fall through blocks.
  Jump height is ~1.3 blocks. Sneak (Shift), sprint (Ctrl or double-tap W), swim, first/third person (F5 or V).
- Water: lakes and beaches, translucent water, swimming (Space up, Shift down), underwater tint and fog, drowning in survival.
  Breaking a block below sea level beside water fills the hole with water. Water does not flow.
- Survival: 10 hearts, fall damage, drowning, slow regeneration, hold left click to mine, mined blocks go to the hotbar,
  placing uses items, death screen with Respawn. E opens a small crafting screen (Log > 4 Planks, 2 Cobblestone > 2 Bricks).
- Creative: infinite blocks, instant breaking, double-tap Space to fly, E opens a block picker, middle click picks a block.
- /gamemode survival|creative (also /gm, or the Game Mode button in the pause menu). Other commands: /spawn, /tp x z, /help.
- Options screen in Minecraft style with sliders: FOV, Render Distance, Mouse Sensitivity, Sound, Brightness,
  plus View Bobbing, Player Names, Block Particles. Saved in your browser.
- Removed: admin panel and password, parkour/combat/cart/push/dance code, player customization, the pen/sketch look.
- Server is now a small relay: players, chat and block edits only (no admin, ids 0-10, reach and body-overlap checks).

CONTROLS
WASD move, Space jump, Shift sneak, Ctrl sprint, Left click break, Right click place, 1-9 or wheel select,
E inventory, T or / chat, F3 debug, F5 or V camera, Esc pause.

NOTES
- No mobs or hunger yet. Survival has health, air and fall damage only.
- Tested here with Node: collision/physics, terrain, a two-client run against the real server (join, movement, break/place sync,
  chat, commands, mining, crafting, fall damage, drowning, respawn). The 3D rendering itself was not run in a real WebGL browser,
  so please look over the visuals (water, first-person hand, third-person camera) on first launch.
