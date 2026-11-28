const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(ROOT, relative);
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, 'index.html')) {
    res.writeHead(403); return res.end('Forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg', '.svg':'image/svg+xml' };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
const clients = new Map();
const queue = [];
const matches = new Map();
let nextId = 1, nextMatch = 1;
const send = (ws, data) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
const broadcast = (data, except = null) => { for (const ws of clients.keys()) if (ws !== except) send(ws, data); };
const publicPlayer = (ws) => { const p = clients.get(ws); return p ? { id:p.id, name:p.name, state:p.state } : null; };
const matchOf = (ws) => { const p = clients.get(ws); return p?.matchId ? matches.get(p.matchId) : null; };
function endMatch(match, reason) {
  if (!match || !matches.has(match.id)) return;
  matches.delete(match.id);
  for (const ws of match.players) {
    const p = clients.get(ws); if (p) p.matchId = null;
    send(ws, { type:'match_end', reason });
  }
}
function leaveQueue(ws) { const i = queue.indexOf(ws); if (i >= 0) queue.splice(i, 1); }
function startMatch(a, b) {
  const id = String(nextMatch++);
  const match = { id, players:[a,b], scores:new Map(), lastTag:new Map() };
  matches.set(id, match);
  const pa = clients.get(a), pb = clients.get(b);
  pa.matchId = id; pb.matchId = id;
  match.scores.set(pa.id, 0); match.scores.set(pb.id, 0);
  send(a, { type:'match_start', matchId:id, opponent:pb.name, spawn:{x:65,y:0,z:0,yaw:-Math.PI/2} });
  send(b, { type:'match_start', matchId:id, opponent:pa.name, spawn:{x:95,y:0,z:0,yaw:Math.PI/2} });
}
function tryTag(ws, msg) {
  const attacker = clients.get(ws), match = matchOf(ws);
  if (!attacker || !match || msg.matchId !== match.id) return;
  const now = Date.now(), last = match.lastTag.get(attacker.id) || 0;
  if (now - last < 500) return;
  match.lastTag.set(attacker.id, now);
  const targetWs = match.players.find(other => other !== ws);
  const target = clients.get(targetWs);
  if (!target || !attacker.state || !target.state) return;
  const dx = target.state.x - attacker.state.x;
  const dz = target.state.z - attacker.state.z;
  const distance = Math.hypot(dx, dz);
  if (distance > 3.8 || distance < 0.01) return;
  const fx = -Math.sin(Number(attacker.state.yaw) || 0);
  const fz = -Math.cos(Number(attacker.state.yaw) || 0);
  const facing = (dx * fx + dz * fz) / distance;
  if (facing < 0.25 || Math.abs((target.state.y || 0) - (attacker.state.y || 0)) > 2.4) return;
  match.scores.set(attacker.id, (match.scores.get(attacker.id) || 0) + 1);
  const scores = Object.fromEntries(match.scores);
  const spawns = new Map([[attacker.id,{x:65,y:0,z:0,yaw:-Math.PI/2}],[target.id,{x:95,y:0,z:0,yaw:Math.PI/2}]]);
  for (const playerWs of match.players) {
    const player = clients.get(playerWs);
    send(playerWs, { type:'pvp_tag', matchId:match.id, attackerId:attacker.id, targetId:target.id, opponentId:playerWs===ws?target.id:attacker.id, scores, spawn:spawns.get(player.id) });
  }
}

wss.on('connection', ws => {
  const player = { id:String(nextId++), name:'Runner', state:{x:0,y:0,z:0,yaw:0}, matchId:null };
  clients.set(ws, player);
  send(ws, { type:'welcome', id:player.id, players:[...clients.keys()].filter(other=>other!==ws).map(publicPlayer) });
  broadcast({ type:'player_join', player:publicPlayer(ws) }, ws);

  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    if (msg.type === 'join') {
      player.name = String(msg.name || 'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16) || 'Runner';
      broadcast({ type:'player_state', player:publicPlayer(ws) }, ws);
    } else if (msg.type === 'state' && msg.state && typeof msg.state === 'object') {
      const s = msg.state;
      const n = v => Number.isFinite(Number(v)) ? Math.max(-10000, Math.min(10000, Number(v))) : 0;
      player.state = { x:n(s.x), y:n(s.y), z:n(s.z), yaw:n(s.yaw), pitch:n(s.pitch), slide:!!s.slide, zip:!!s.zip, climb:!!s.climb, weapon:0, mode:s.mode === 'pvp' ? 'pvp' : 'parkour' };
      broadcast({ type:'player_state', player:publicPlayer(ws) }, ws);
    } else if (msg.type === 'pvp_queue') {
      if (player.matchId) return;
      if (!queue.includes(ws)) queue.push(ws);
      if (queue.length >= 2) {
        const a = queue.shift(), b = queue.shift();
        if (clients.has(a) && clients.has(b)) startMatch(a,b);
      } else send(ws, { type:'pvp_waiting' });
    } else if (msg.type === 'pvp_cancel') {
      leaveQueue(ws);
    } else if (msg.type === 'pvp_leave') {
      leaveQueue(ws); const match = matchOf(ws); if (match) endMatch(match, 'Opponent left · match ended.');
    } else if (msg.type === 'tag') {
      tryTag(ws, msg);
    }
  });
  ws.on('close', () => {
    leaveQueue(ws);
    const match = matchOf(ws); if (match) endMatch(match, 'Opponent disconnected · match ended.');
    clients.delete(ws);
    broadcast({ type:'player_leave', id:player.id });
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Pen Parkour server listening on ${PORT}`));
