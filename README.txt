PEN PARKOUR v1.09

Files
- index.html: browser game
- server.js: multiplayer room server
- package.json: Node.js dependencies and start command

New in v1.09
- Simple mitten-style hands with no visible fingers, in first person and third person.
- Expanded course progression to 16 displayed levels.
- New pen-drawn level gates and redesigned course landmarks.
- Water basins slow the runner; magma basins damage and bounce the runner.
- Settings menu includes Performance Mode, which lowers render resolution and hides distant decorative doodles.
- Performance preference is saved locally in the browser.

Controls
WASD move, Space jump, Shift sprint, C slide, E grab zipline, W climb, S descend ladder, M leave match.

Multiplayer
Run npm install, then npm start. Configure your hosting provider to expose the server port.

Note
This update preserves the existing multiplayer server protocol. Test the new course and performance settings in the target browser/device before public release.
