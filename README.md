# Greenfield Voxel World 5.0

A shared Minecraft-style voxel sandbox with Survival and Creative modes.

## Run

```bash
npm install
npm start
```

Open `http://localhost:8000` (or the hosted server URL), then hard-refresh with Ctrl+F5.

## Controls

- WASD: move
- Space: jump; hold Space while swimming to rise
- Mouse: look
- Left click: break block
- Right click: place selected block
- 1–0: select hotbar slots (Water is slot 0)
- Mouse wheel: change selected block
- V / mouse wheel with Shift: toggle or adjust third-person camera
- O: open settings while playing
- M: return to the world menu
- `/gamemode survival`
- `/gamemode creative`

## Modes

- Survival: health and hunger; hunger slowly drains and low hunger can cause damage.
- Creative: flight, no hunger drain, and no damage.

## Included changes

- Reworked voxel movement collision with swept substeps to reduce block tunnelling.
- Water blocks generate in low terrain, render with the water atlas tile, and do not act as solid ground; swimming applies buoyancy and drag.
- Admin console and character customization entry points are removed from the interface and admin network commands are disabled.
- Existing shared voxel edits, streamed chunks, exposed-face meshing, and multiplayer presence remain.
- Settings keep graphics, FOV, sensitivity, camera, and interface options in the existing settings panel.

## Notes

The game uses the existing embedded voxel texture atlas and Three.js CDN dependency. Server-side world edits remain in-memory and reset when the server process restarts. Syntax checks passed for client and server JavaScript; a live browser / multi-client test was not available in this environment.
