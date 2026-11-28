const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const PORT=Number(process.env.PORT)||8000,ROOT=__dirname;
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent((req.url||'/').split('?')[0]);const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');const file=path.resolve(ROOT,relative);if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html')){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
const wss=new WebSocketServer({server,maxPayload:16*1024}),clients=new Map(),rooms=new Map();let nextId=1,nextRoom=1;
// Shared simulation runs on the server clock, never on a player's animation loop.

const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(d));};
const playerOf=ws=>clients.get(ws),roomOf=ws=>{const p=playerOf(ws);return p?.roomId?rooms.get(p.roomId):null;};
const pub=p=>({id:p.id,name:p.name,state:p.state});
function roomList(){return [...rooms.values()].filter(r=>r.status==='waiting').map(r=>({id:r.id,name:r.name,map:r.map,mode:r.mode,players:r.players.length,max:8,ownerName:playerOf(r.owner)?.name||'Host'}));}
function updateRooms(){for(const ws of clients.keys())send(ws,{type:'room_list',rooms:roomList()});}
function sendRoom(r,d){for(const ws of r.players)send(ws,d);}
function leaveRoom(ws){
 const p=playerOf(ws);if(!p)return;
 const r=p.roomId?rooms.get(p.roomId):null;
 if(!r){p.roomId=null;send(ws,{type:'room_left'});updateRooms();return;}
 const wasOwner=r.owner===ws;
 r.players=r.players.filter(x=>x!==ws);p.roomId=null;
 if(!r.players.length){rooms.delete(r.id);}
 else if(r.status==='playing'){
   if(wasOwner)r.owner=r.players[0];
   if(!r.players.some(x=>{const q=playerOf(x);return q&&!q.spectator&&x.readyState===WebSocket.OPEN;}))r.emptySince=Date.now();
   sendRoom(r,{type:'player_leave',id:p.id});
   if(wasOwner)sendRoom(r,{type:'host_changed',hostId:playerOf(r.owner)?.id||null});
 } else {
   if(wasOwner)r.owner=r.players[0];
   sendRoom(r,{type:'room_update',room:roomInfo(r)});
 }
 send(ws,{type:'room_left'});updateRooms();
}
function roomInfo(r){return{id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8};}
function createRoom(ws,msg){const p=playerOf(ws);if(!p)return;if(p.roomId&&!rooms.has(p.roomId))p.roomId=null;if(p.roomId){send(ws,{type:'error',message:'Leave your current room before creating another.'});return;}const map=['sketch-yard','neon-plaza','rooftop-grid'].includes(msg.map)?msg.map:'sketch-yard';const mode='parkour';const id=String(nextRoom++);const r={id,mode,name:String(msg.name||`${p.name}'s room`).replace(/[<>\u0000-\u001f]/g,'').slice(0,24)||'New room',map,seed:1369946334,owner:ws,players:[ws],status:'waiting',worldClock:0};rooms.set(id,r);p.roomId=id;send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function joinRoom(ws,msg){const p=playerOf(ws),r=rooms.get(String(msg.roomId));if(p?.roomId&&!rooms.has(p.roomId))p.roomId=null;if(!p||p.roomId||!r||r.status!=='waiting'||r.players.length>=8){send(ws,{type:'error',message:p?.roomId?'Leave your current room first.':'That room is unavailable or full.'});return;}r.players.push(ws);p.roomId=r.id;sendRoom(r,{type:'room_update',room:roomInfo(r)});send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function spawnFor(r,ws){const i=Math.max(0,r.players.indexOf(ws));return{x:i%2?102:58,y:0,z:((Math.floor(i/2)%4)-1.5)*12,yaw:i%2?Math.PI/2:-Math.PI/2};}
function startRoom(ws){const r=roomOf(ws);if(!r||r.owner!==ws||r.status!=='waiting'||r.players.length<2){send(ws,{type:'error',message:'Only the room owner can start, and at least 2 players are required.'});return;}r.status='playing';r.startedAt=Date.now();r.emptySince=null;r.worldClock=0;const spawns=new Map();
 r.players.forEach((x,i)=>{const p=playerOf(x),index=r.players.indexOf(x),spawn=r.mode==='parkour'?{x:((index%4)-1.5)*1.15,y:0,z:0,yaw:0}:{...spawnFor(r,x)};spawns.set(x,spawn);p.spectator=false;p.state={...spawn,pitch:0,slide:false,zip:false,climb:false,mode:r.mode};});
 r.players.forEach(x=>{const p=playerOf(x),spawn=spawns.get(x);send(x,{type:'match_start',room:roomInfo(r),mode:r.mode,seed:r.seed,you:p.id,spawn,startedAt:r.startedAt,serverNow:Date.now()});});updateRooms();}

function parkourDeath(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||msg.roomId!==r.id||p.spectator)return;p.spectator=true;p.state={...p.state,dead:true};if(!r.players.some(x=>{const q=playerOf(x);return q&&!q.spectator&&x.readyState===WebSocket.OPEN;}))r.emptySince=Date.now();send(ws,{type:'parkour_dead',roomId:r.id,reason:String(msg.reason||'Run over').slice(0,80)});sendRoom(r,{type:'player_spectate',id:p.id,name:p.name});leaveRoom(ws);}


wss.on('connection',ws=>{const p={id:String(nextId++),name:'Runner',state:{x:0,y:0,z:0,yaw:0,pitch:0},roomId:null,lastSeen:Date.now(),spectator:false};clients.set(ws,p);send(ws,{type:'welcome',id:p.id,players:[...clients].filter(([x])=>x!==ws).map(([,q])=>pub(q)),rooms:roomList()});for(const [other,q] of clients)if(other!==ws)send(other,{type:'player_join',player:pub(p)});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;p.lastSeen=Date.now();
if(m.type==='join'){p.name=String(m.name||'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16)||'Runner';if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='state'&&m.state&&typeof m.state==='object'){const s=m.state,n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):0;p.state={x:n(s.x),y:n(s.y),z:n(s.z),yaw:n(s.yaw),pitch:n(s.pitch),vx:n(s.vx),vy:n(s.vy),vz:n(s.vz),ground:s.ground!==false,slide:!!s.slide,zip:!!s.zip,climb:!!s.climb,sprint:!!s.sprint,eye:n(s.eye),dip:n(s.dip),mode:'parkour'};if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='get_rooms')send(ws,{type:'room_list',rooms:roomList()});
else if(m.type==='create_room')createRoom(ws,m);
else if(m.type==='join_room')joinRoom(ws,m);
else if(m.type==='start_room')startRoom(ws);
else if(m.type==='leave_room')leaveRoom(ws);
else if(m.type==='parkour_death')parkourDeath(ws,m);
});ws.on('close',()=>{leaveRoom(ws);clients.delete(ws);for(const [other] of clients)send(other,{type:'player_leave',id:p.id});updateRooms();});});

// No enemy or combat simulation exists in the co-op server.
setInterval(()=>{for(const [id,r] of rooms){if(!r.players.length){rooms.delete(id);continue;}if(r.status==='playing'&&r.emptySince&&Date.now()-r.emptySince>60000){sendRoom(r,{type:'room_end',reason:'Room closed because every runner finished or left.'});for(const ws of r.players){const p=playerOf(ws);if(p)p.roomId=null;}rooms.delete(id);}}updateRooms();},15000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Pen Parkour server listening on ${PORT}`));
