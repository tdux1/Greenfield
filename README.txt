PEN PARKOUR v1.56 — MINIGAME STABILITY FIXES (bug fixes only, no gameplay changes)

INSTALL: stop the server, replace index.html / server.js / package.json, run `npm install`, then `npm start`.
Players with an old cached page should hard-refresh (Ctrl+F5) so client and server versions match.

FIXED
1. Dying / falling broke the minigame
   - Falling below the map used to teleport you to world origin (0,0,0) in EVERY game and phase.
     In Sumo/Lava that put an eliminated player back on the arena as a ghost; in Falling Tiles it
     dropped you into an endless fall loop. Now:
     * Eliminated runners go to a spectator deck above the arena, are hidden from other players,
       and come back automatically at the next lobby/round.
     * Falling in the lobby (or before the round starts) returns you to your own spawn.
   - The original parkour death/respawn/fall-damage code can no longer run inside minigames
     (killPlayer, respawn and hurt are routed to the minigame handler).
2. Jumping/falling through the map (also in solo)
   - Fast falls could skip over thin floors (tiles, lobby, sumo) in a single frame. The player
     controller now checks the floor you crossed during the frame (swept landing), which also
     fixes the same bug in normal parkour.
   - Lobby side rails were only 1 m high and could be hopped over; they are now 2.6 m.
   - Sumo used one square collider under a round arena, so you could stand on empty corners.
     It now uses a circle-shaped collider.
3. Leftover players
   - After leaving a room, ex-roommates could stay on screen for ~12 s; all remote players are now
     cleared on leave / room end / menu return.
   - Players who connected while you were in the arena no longer appear in your arena.
   - Anyone not in your minigame room is removed from your view on every state update.
   - Leaving the minigame while eliminated no longer leaves your own runner invisible.
4. Multiplayer sync
   - Remote players were fed both live packets and the slower room snapshot, causing jitter.
     Snapshots now only supply positions when live packets are missing.
   - Falling Tiles timers used the server clock compared to each player's own clock. The server now
     sends its time and clients correct for the offset, so tiles collapse at the same moment.
5. Server rules
   - Sumo / Tiles timeout winner was chosen by LOWEST height (random-looking). Sumo now picks the
     player closest to the centre, Tiles picks the highest survivor.
   - Players who arrive while the results screen is showing now join the same room instead of
     creating a separate empty one.
6. Version mismatch: client said 1.54 while server/package said 1.55. All are now 1.56.

NOT CHANGED (noted for later)
- Rising Danger: the hazard reaches 7.0 m at 15 s, just above the top step (6.95 m), so a round that
  nobody wins by height can end as a draw. Say the word and I will cap it or lengthen the round.
- Lava is still a flat colour; animated lava and the other visual upgrades were skipped because
  this pass was bug fixes only.

TESTING DONE
- Syntax check of server.js and inline client JavaScript.
- Automated 3-player server test: lobby -> round -> fall elimination -> results -> late join -> leave.
- NOT done: live browser play-test and FPS measurement. Please try solo + 2 players once.
