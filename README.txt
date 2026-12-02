Greenfield Global v3.3 — Meadow Haven

This update adds a first authored 3D exploration region to the existing shared Global World.

Meadow Haven includes:
- A connected winding dirt trail with readable route branches.
- A modeled timber-and-plaster outpost cabin with roof, porch, door, windows and chimney.
- A shoreline lake with water, rock edging and a wooden dock.
- An ancient circular sanctuary with broken columns and lintel pieces.
- Low-poly tree clusters, mossy boulders, lanterns, a footbridge and restrained flower patches.
- Soft green lighting, atmospheric fog and directional shadows.
- Basic collision volumes for tree trunks, rocks, cabin walls, dock, bridge and ruin columns.
- A collider opening below the lake so it is not a walkable flat surface.

The map is built from real Three.js mesh geometry and materials at runtime; it does not depend on external model downloads. It is a deliberately scoped first region, not six placeholder regions.

Run:
  npm install
  npm start

Then open the server URL and hard-refresh with Ctrl+F5.

Multiplayer:
All players still join the same Global World on the same server process. The server assigns arrivals around the central Meadow Haven clearing.

Validation:
The client inline JavaScript and server JavaScript pass Node syntax checks. A live browser/multiplayer test and FPS measurement were not completed in this environment. The environment uses procedural low-poly assets; the current version does not yet include imported professionally sculpted GLB assets or a full quest/event system.


Version 3.3 changes:
- The game now opens to the main menu instead of joining the Global World automatically.
- Settings, Controls and Character customization remain accessible before joining and after pressing M / Escape.
- Click ENTER GLOBAL WORLD when ready; only then is the player added to global multiplayer presence.


Version 3.3 hotfix:
- Fixed a fatal JavaScript initialization-order error: scene lights were added before the scene was constructed. This stopped the client script before menu controls and multiplayer setup could initialize.
