const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer, WebSocket } = require('ws');
const PORT = Number(process.env.PORT) || 8000, ROOT = __dirname;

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
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json'
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
const clients = new Map(), rooms = new Map();
let nextId = 1, nextRoom = 1;

const send = (ws, d) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(d)); };
const playerOf = ws => clients.get(ws);
const roomOf = ws => { const p = playerOf(ws); return p?.roomId ? rooms.get(p.roomId) : null; };
const pub = p => ({ id: p.id, name: p.name, state: p.state });

function roomList() {
  return [...rooms.values()]
    .filter(r => r.status === 'waiting')
    .map(r => ({
      id: r.id,
      name: r.name,
      mode: r.mode,
      players: r.players.length,
      max: 8,
      ownerName: playerOf(r.owner)?.name || 'Host'
    }));
}

function updateRooms() {
  const list = roomList();
  for (const ws of clients.keys()) send(ws, { type: 'room_list', rooms: list });
}

function sendRoom(r, d) {
  for (const ws of r.players) send(ws, d);
}

function roomInfo(r) {
  return {
    id: r.id,
    name: r.name,
    mode: r.mode,
    status: r.status,
    ownerId: playerOf(r.owner)?.id || null,
    players: r.players.map(ws => pub(playerOf(ws))).filter(Boolean),
    max: 8
  };
}

function leaveRoom(ws) {
  const p = playerOf(ws);
  if (!p) return;
  const r = p.roomId ? rooms.get(p.roomId) : null;
  p.roomId = null;
  if (!r) {
    updateRooms();
    return;
  }
  const wasOwner = r.owner === ws;
  r.players = r.players.filter(x => x !== ws);
  if (!r.players.length) {
    rooms.delete(r.id);
  } else if (r.status === 'playing') {
    if (wasOwner) r.owner = r.players[0];
    sendRoom(r, { type: 'player_leave', id: p.id });
    if (wasOwner) sendRoom(r, { type: 'host_changed', hostId: playerOf(r.owner)?.id || null });
  } else {
    if (wasOwner) r.owner = r.players[0];
    sendRoom(r, { type: 'room_update', room: roomInfo(r) });
  }
  updateRooms();
}

function createRoom(ws, msg) {
  const p = playerOf(ws);
  if (!p) return;
  if (p.roomId) leaveRoom(ws);
  const mode = msg.mode === 'race' ? 'race' : 'coop';
  const id = String(nextRoom++);
  const cleanName = String(msg.name || `${p.name}'s room`).replace(/[<>\u0000-\u001f]/g, '').slice(0, 24) || 'New room';
  const r = {
    id,
    mode,
    name: cleanName,
    seed: ((Date.now() ^ (nextRoom * 2654435761)) >>> 0) || 1369946334,
    owner: ws,
    players: [ws],
    status: 'waiting'
  };
  rooms.set(id, r);
  p.roomId = id;
  send(ws, { type: 'room_joined', room: roomInfo(r), you: p.id });
  updateRooms();
}

function joinRoom(ws, msg) {
  const p = playerOf(ws);
  if (!p) return;
  if (p.roomId) leaveRoom(ws);
  const r = rooms.get(String(msg.roomId));
  if (!r || r.status !== 'waiting' || r.players.length >= 8) {
    send(ws, { type: 'error', message: 'That room is unavailable.' });
    return;
  }
  r.players.push(ws);
  p.roomId = r.id;
  sendRoom(r, { type: 'room_update', room: roomInfo(r) });
  send(ws, { type: 'room_joined', room: roomInfo(r), you: p.id });
  updateRooms();
}

function startRoom(ws) {
  const r = roomOf(ws);
  if (!r || r.owner !== ws || r.status !== 'waiting' || r.players.length < 2) {
    send(ws, { type: 'error', message: 'Only the room owner can start, and at least 2 players are required.' });
    return;
  }
  r.status = 'playing';
  r.startedAt = Date.now();
  const spawns = new Map();
  r.players.forEach((x, index) => {
    const p = playerOf(x);
    const spawn = { x: ((index % 4) - 1.5) * 1.15, y: 0, z: 0, yaw: 0 };
    spawns.set(x, spawn);
    p.state = { ...spawn, pitch: 0, slide: false, zip: false, climb: false };
  });
  r.players.forEach(x => {
    const p = playerOf(x);
    send(x, {
      type: 'match_start',
      room: roomInfo(r),
      mode: r.mode,
      seed: r.seed,
      you: p.id,
      spawn: spawns.get(x),
      startedAt: r.startedAt,
      serverNow: Date.now()
    });
  });
  updateRooms();
}

function parkourDeath(ws, msg) {
  const p = playerOf(ws), r = roomOf(ws);
  if (!p || !r || msg.roomId !== r.id) return;
  const id = p.id;
  const wasOwner = r.owner === ws;
  r.players = r.players.filter(x => x !== ws);
  p.roomId = null;
  send(ws, { type: 'parkour_dead' });
  sendRoom(r, { type: 'player_leave', id });
  if (!r.players.length) {
    rooms.delete(r.id);
  } else if (wasOwner) {
    r.owner = r.players[0];
    sendRoom(r, { type: 'host_changed', hostId: playerOf(r.owner)?.id || null });
  }
  updateRooms();
}

wss.on('connection', ws => {
  const p = { id: String(nextId++), name: 'Runner', state: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, roomId: null };
  clients.set(ws, p);
  send(ws, { type: 'welcome', id: p.id, players: [...clients].filter(([x]) => x !== ws).map(([, q]) => pub(q)), rooms: roomList() });
  for (const [other] of clients) if (other !== ws) send(other, { type: 'player_join', player: pub(p) });

  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw.toString()); } catch { return; }
    if (!m || typeof m.type !== 'string') return;

    if (m.type === 'join') {
      p.name = String(m.name || 'Runner').replace(/[<>\u0000-\u001f]/g, '').slice(0, 16) || 'Runner';
      if (p.roomId) {
        const r = roomOf(ws);
        if (r) for (const other of r.players) if (other !== ws) send(other, { type: 'player_state', player: pub(p) });
      } else {
        for (const [other, q] of clients) if (other !== ws && !q.roomId) send(other, { type: 'player_state', player: pub(p) });
      }
    } else if (m.type === 'state' && m.state && typeof m.state === 'object') {
      const s = m.state, n = v => Number.isFinite(Number(v)) ? Math.max(-10000, Math.min(10000, Number(v))) : 0;
      p.state = {
        x: n(s.x), y: n(s.y), z: n(s.z), yaw: n(s.yaw), pitch: n(s.pitch),
        vx: n(s.vx), vy: n(s.vy), vz: n(s.vz),
        ground: s.ground !== false, slide: !!s.slide, zip: !!s.zip, climb: !!s.climb, sprint: !!s.sprint,
        eye: n(s.eye), dip: n(s.dip)
      };
      if (p.roomId) {
        const r = roomOf(ws);
        if (r) for (const other of r.players) if (other !== ws) send(other, { type: 'player_state', player: pub(p) });
      } else {
        for (const [other, q] of clients) if (other !== ws && !q.roomId) send(other, { type: 'player_state', player: pub(p) });
      }
    } else if (m.type === 'get_rooms') {
      send(ws, { type: 'room_list', rooms: roomList() });
    } else if (m.type === 'create_room') {
      createRoom(ws, m);
    } else if (m.type === 'join_room') {
      joinRoom(ws, m);
    } else if (m.type === 'start_room') {
      startRoom(ws);
    } else if (m.type === 'leave_room') {
      leaveRoom(ws);
    } else if (m.type === 'world_snapshot') {
      const r = roomOf(ws);
      if (r && r.status === 'playing' && r.owner === ws && m.roomId === r.id) {
        sendRoom(r, { type: 'world_snapshot', roomId: r.id, clock: Math.max(0, Number(m.clock) || 0) });
      }
    } else if (m.type === 'parkour_death') {
      parkourDeath(ws, m);
    }
  });

  ws.on('close', () => {
    leaveRoom(ws);
    clients.delete(ws);
    for (const [other] of clients) send(other, { type: 'player_leave', id: p.id });
    updateRooms();
  });
});

server.listen(PORT, '0.0.0.0', () => console.log(`Pen Parkour server listening on ${PORT}`));
