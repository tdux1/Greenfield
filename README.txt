Greenfield Global v4.0 — Voxel World

Major update:
- Replaced the flat ground with deterministic, Minecraft-style voxel terrain.
- Terrain is streamed in 16×16 chunks around the player.
- Chunk meshes include only exposed block faces; fully enclosed block faces are never built.
- Three.js frustum culling skips chunks outside the camera view.
- Left click breaks blocks; right click places the selected block; keys 1–6 select block types.
- Block edits are stored and broadcast by the server, so Global World players share the same edits.
- Terrain collision queries only nearby voxel columns rather than scanning the whole terrain.

Run: npm install && npm start
Open the server URL and hard refresh (Ctrl+F5).

Note: terrain is generated from a deterministic height field, not copied Minecraft terrain. The client and server syntax checks are included in validation; live browser and multi-client testing still need to be performed.
