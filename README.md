# Greenfield Voxel World 5.1

A shared Minecraft-style voxel sandbox with Survival and Creative modes.

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:8000`. Do not open `index.html` with `file://`; multiplayer requires the Node server and its WebSocket endpoint.

## Deploy online (Render / Railway / any Node host)

1. Upload the entire project folder (including `render.yaml`) to a GitHub repository.
2. In Render, choose **New → Blueprint** and select that repository; the included `render.yaml` creates a Node Web Service (not a static site).
3. Build command: `npm install`
4. Start command: `npm start`
5. Use the host's generated HTTPS URL. The client automatically selects `wss://` when served over HTTPS.
6. Ensure the host supports WebSocket upgrades and keeps one Node process running. The `/healthz` endpoint returns server health and the current online-player count.

All players must open the **same deployed URL** to meet in the same global world. The game server is authoritative for player presence and shared block edits. Block edits are currently held in memory and reset when the server restarts.

## Controls

- WASD: move
- Space: jump; hold Space while swimming to rise
- Mouse: look
- Left click: break block
- Right click: place block
- 1–9 / 0: select hotbar slots
- Mouse wheel: change selected block
- V: toggle third-person camera
- O: open settings while playing
- M: return to the world menu
- `/gamemode survival`
- `/gamemode creative`

## Performance and networking changes in 5.1

- Voxel chunk meshing samples each chunk and its one-block border once, then reuses cached voxel values for exposed-face and ambient-occlusion checks.
- Initial terrain radius reduced from 7×7 to 5×5 chunks; only one queued chunk is meshed per animation frame to avoid long main-thread stalls.
- Client reconnects with capped exponential backoff and re-enters the global world after a dropped connection.
- Server has a `/healthz` health endpoint and WebSocket ping/pong cleanup for stale connections.
- `ws` dependency pinned to a known published 8.x range.

## Notes

The project still uses the embedded voxel texture atlas and Three.js CDN dependency. A live two-browser test and hosted deployment cannot be completed from this local build environment; deploy the Node service and test with two browser sessions using the same URL.
