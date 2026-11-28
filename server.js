const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer, WebSocket } = require("ws");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 8000);
const HOST = process.env.HOST || "0.0.0.0";
const GAME_FILE = path.join(__dirname, "index.html");
const players = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ok: true, players: players.size }));
  }
  if (req.url === "/" || req.url === "/index.html") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    return fs.createReadStream(GAME_FILE).pipe(res);
  }
  res.writeHead(404); res.end("Not found");
});

const wss = new WebSocketServer({ server, maxPayload: 4096 });
function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function broadcast(data, except = null) {
  for (const ws of wss.clients) if (ws !== except) send(ws, data);
}
function cleanName(value) {
  return String(value || "Runner").replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 16) || "Runner";
}
function validState(s) {
  if (!s || typeof s !== "object") return null;
  const n = {};
  for (const k of ["x", "y", "z", "yaw", "pitch"]) {
    const v = Number(s[k]);
    if (!Number.isFinite(v) || Math.abs(v) > 100000) return null;
    n[k] = v;
  }
  n.slide = !!s.slide; n.zip = !!s.zip; n.climb = !!s.climb;
  n.weapon = Number(s.weapon) === 1 ? 1 : 0;
  return n;
}

wss.on("connection", ws => {
  ws.id = crypto.randomUUID();
  ws.alive = true;
  ws.on("pong", () => { ws.alive = true; });
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "join") {
      if (ws.joined) return;
      if (players.size >= 20) return send(ws, { type: "error", message: "Room is full (20 players max)." });
      ws.joined = true;
      ws.player = { id: ws.id, name: cleanName(msg.name), state: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, slide: false, zip: false, climb: false, weapon: 0 } };
      players.set(ws.id, ws.player);
      send(ws, { type: "welcome", id: ws.id, players: [...players.values()].filter(p => p.id !== ws.id) });
      broadcast({ type: "player_join", player: ws.player }, ws);
      console.log(`${ws.player.name} joined (${players.size})`);
    } else if (msg.type === "state" && ws.joined) {
      const state = validState(msg.state);
      if (!state) return;
      ws.player.state = state;
      broadcast({ type: "player_state", player: ws.player }, ws);
    }
  });
  ws.on("close", () => {
    if (ws.joined) {
      players.delete(ws.id);
      broadcast({ type: "player_leave", id: ws.id });
      console.log(`${ws.player.name} left (${players.size})`);
    }
  });
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 30000);
wss.on("close", () => clearInterval(heartbeat));

server.listen(PORT, HOST, () => {
  console.log(`Pen Parkour multiplayer server running at http://localhost:${PORT}`);
  console.log(`For LAN play, other players can use http://YOUR-LAN-IP:${PORT}`);
});
