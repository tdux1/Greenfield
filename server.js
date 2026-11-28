const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const PORT=Number(process.env.PORT)||8000,ROOT=__dirname;
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent((req.url||'/').split('?')[0]);const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');const file=path.resolve(ROOT,relative);if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html')){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
const wss=new WebSocketServer({server,maxPayload:16*1024}),clients=new Map(),rooms=new Map();let nextId=1,nextRoom=1;
const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(d));};
const playerOf=ws=>clients.get(ws),roomOf=ws=>{const p=playerOf(ws);return p?.roomId?rooms.get(p.roomId):null;};
const pub=p=>({id:p.id,name:p.name,state:p.state});
function roomList(){return [...rooms.values()].filter(r=>r.status==='waiting').map(r=>({id:r.id,name:r.name,map:r.map,mode:r.mode,players:r.players.length,max:8,ownerName:playerOf(r.owner)?.name||'Host'}));}
function updateRooms(){for(const ws of clients.keys())send(ws,{type:'room_list',rooms:roomList()});}
function sendRoom(r,d){for(const ws of r.players)send(ws,d);}
function leaveRoom(ws){
 const p=playerOf(ws),r=roomOf(ws);if(!p||!r)return;
 const wasOwner=r.owner===ws;
 r.players=r.players.filter(x=>x!==ws);p.roomId=null;
 if(!r.players.length){rooms.delete(r.id);}
 else if(r.status==='playing'){
   // A player leaving (including pressing M or closing the tab) never ends the shared match.
   if(wasOwner)r.owner=r.players[0];
   sendRoom(r,{type:'player_leave',id:p.id});if(wasOwner)sendRoom(r,{type:'host_changed',hostId:playerOf(r.owner)?.id||null});
 }
 else {if(wasOwner)r.owner=r.players[0];sendRoom(r,{type:'room_update',room:roomInfo(r)});}
 updateRooms();
}
function roomInfo(r){return{id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8};}
function createRoom(ws,msg){const p=playerOf(ws);if(!p||p.roomId)return;const map=['sketch-yard','neon-plaza','rooftop-grid'].includes(msg.map)?msg.map:'sketch-yard';const mode=msg.mode==='parkour'?'parkour':'arena';const id=String(nextRoom++);const r={id,mode,name:String(msg.name||`${p.name}'s room`).replace(/[<>\u0000-\u001f]/g,'').slice(0,24)||'New room',map,seed:1369946334,owner:ws,players:[ws],status:'waiting',scores:new Map(),lastShot:new Map()};rooms.set(id,r);p.roomId=id;send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function joinRoom(ws,msg){const p=playerOf(ws),r=rooms.get(String(msg.roomId));if(!p||p.roomId||!r||r.status!=='waiting'||r.players.length>=8){send(ws,{type:'error',message:'That room is unavailable.'});return;}r.players.push(ws);p.roomId=r.id;sendRoom(r,{type:'room_update',room:roomInfo(r)});send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function spawnFor(r,ws){const i=Math.max(0,r.players.indexOf(ws));return{x:i%2?102:58,y:0,z:((Math.floor(i/2)%4)-1.5)*12,yaw:i%2?Math.PI/2:-Math.PI/2};}
function startRoom(ws){const r=roomOf(ws);if(!r||r.owner!==ws||r.status!=='waiting'||r.players.length<2){send(ws,{type:'error',message:'Only the room owner can start, and at least 2 players are required.'});return;}r.status='playing';r.startedAt=Date.now();r.scores=new Map();r.deaths=new Map();r.hp=new Map();r.players.forEach(x=>{const p=playerOf(x);r.scores.set(p.id,0);r.deaths.set(p.id,0);r.hp.set(p.id,100);});const spawns=new Map();
 r.players.forEach((x,i)=>{const p=playerOf(x),index=r.players.indexOf(x),spawn=r.mode==='parkour'?{x:((index%4)-1.5)*1.15,y:0,z:0,yaw:0}:{...spawnFor(r,x)};spawns.set(x,spawn);p.state={...spawn,pitch:0,slide:false,zip:false,climb:false,mode:r.mode};});
 r.players.forEach(x=>{const p=playerOf(x),spawn=spawns.get(x);send(x,{type:'match_start',room:roomInfo(r),mode:r.mode,seed:r.seed,you:p.id,spawn,startedAt:r.startedAt,serverNow:Date.now(),stats:{kills:0,deaths:0,hp:100}});});updateRooms();}

function parkourDeath(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||msg.roomId!==r.id)return;const id=p.id;r.players=r.players.filter(x=>x!==ws);p.roomId=null;send(ws,{type:'parkour_dead'});sendRoom(r,{type:'player_leave',id});if(!r.players.length)rooms.delete(r.id);else if(r.owner===ws){r.owner=r.players[0];sendRoom(r,{type:'host_changed',hostId:playerOf(r.owner)?.id||null});}}
function shoot(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||msg.roomId!==r.id)return;const melee=Number(msg.weapon)===0,now=Date.now(),cooldown=melee?420:180;if(now-(r.lastShot.get(p.id)||0)<cooldown)return;r.lastShot.set(p.id,now);const s=p.state;if(!s)return;const yaw=Number(s.yaw)||0,pitch=Number(s.pitch)||0,c=Math.cos(pitch),dx=-Math.sin(yaw)*c,dy=Math.sin(pitch),dz=-Math.cos(yaw)*c;let best=null,bestT=melee?3.2:42;
for(const other of r.players){if(other===ws)continue;const q=playerOf(other);if(!q?.state)continue;const tx=q.state.x-s.x,ty=(q.state.y||0)+1.05-((s.y||0)+1.45),tz=q.state.z-s.z;const along=tx*dx+ty*dy+tz*dz;if(along<0||along>bestT)continue;const side=Math.hypot(tx-dx*along,ty-dy*along,tz-dz*along);if(side<(melee?1.35:.9)){best=q;bestT=along;}}
if(!best)return;const damage=melee?38:34,hp=Math.max(0,(r.hp.get(best.id)??100)-damage);r.hp.set(best.id,hp);const targetWs=r.players.find(x=>playerOf(x)?.id===best.id);let eliminated=false,killerName=p.name;if(hp<=0){eliminated=true;r.scores.set(p.id,(r.scores.get(p.id)||0)+1);r.deaths.set(best.id,(r.deaths.get(best.id)||0)+1);r.hp.set(best.id,100);}
const scores=Object.fromEntries(r.scores),deaths=Object.fromEntries(r.deaths),respawn=eliminated?{[best.id]:spawnFor(r,targetWs)}:{};sendRoom(r,{type:'score_update',scores,deaths,hp:Object.fromEntries(r.hp),scorer:p.id,target:best.id,damage,eliminated,killerName,targetName:best.name,respawn});if(eliminated){const target=playerOf(targetWs);if(target)target.state={...target.state,...respawn[best.id]};}}
wss.on('connection',ws=>{const p={id:String(nextId++),name:'Runner',state:{x:0,y:0,z:0,yaw:0,pitch:0},roomId:null};clients.set(ws,p);send(ws,{type:'welcome',id:p.id,players:[...clients].filter(([x])=>x!==ws).map(([,q])=>pub(q)),rooms:roomList()});for(const [other,q] of clients)if(other!==ws)send(other,{type:'player_join',player:pub(p)});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;
if(m.type==='join'){p.name=String(m.name||'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16)||'Runner';if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='state'&&m.state&&typeof m.state==='object'){const s=m.state,n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):0;p.state={x:n(s.x),y:n(s.y),z:n(s.z),yaw:n(s.yaw),pitch:n(s.pitch),vx:n(s.vx),vy:n(s.vy),vz:n(s.vz),ground:s.ground!==false,slide:!!s.slide,zip:!!s.zip,climb:!!s.climb,sprint:!!s.sprint,attack:!!s.attack,weapon:Number(s.weapon)===1?1:0,eye:n(s.eye),dip:n(s.dip),mode:s.mode==='pvp'?'pvp':'parkour'};if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='get_rooms')send(ws,{type:'room_list',rooms:roomList()});
else if(m.type==='create_room')createRoom(ws,m);
else if(m.type==='join_room')joinRoom(ws,m);
else if(m.type==='start_room')startRoom(ws);
else if(m.type==='leave_room')leaveRoom(ws);
else if(m.type==='world_snapshot'){const r=roomOf(ws);if(r&&r.status==='playing'&&r.owner===ws&&m.roomId===r.id){const enemies=Array.isArray(m.enemies)?m.enemies.slice(0,180).map(e=>({id:String(e.id||'').slice(0,80),x:Number(e.x)||0,y:Number(e.y)||0,z:Number(e.z)||0,hp:Math.max(0,Math.min(150,Number(e.hp)||0)),dead:!!e.dead,yaw:Number(e.yaw)||0,st:String(e.st||'i').slice(0,2),t:Number(e.t)||0,dir:Number(e.dir)||1,ph:Number(e.ph)||0,legL:Number(e.legL)||0,legR:Number(e.legR)||0,armL:Number(e.armL)||0,armR:Number(e.armR)||0})):[];sendRoom(r,{type:'world_snapshot',roomId:r.id,clock:Math.max(0,Number(m.clock)||0),enemies});}}
else if(m.type==='enemy_hit'){const r=roomOf(ws),p=playerOf(ws);if(r&&r.status==='playing'&&m.roomId===r.id&&p){const host=playerOf(r.owner);if(host)send(r.owner,{type:'enemy_hit',roomId:r.id,enemyId:String(m.enemyId||'').slice(0,80),power:Math.max(0,Math.min(30,Number(m.power)||0)),from:p.id});}}
else if(m.type==='npc_damage'){const r=roomOf(ws),p=playerOf(ws);if(r&&r.status==='playing'&&r.owner===ws&&m.roomId===r.id){const target=r.players.find(x=>playerOf(x)?.id===String(m.targetId));if(target)send(target,{type:'npc_damage',roomId:r.id,damage:Math.max(0,Math.min(40,Number(m.damage)||0))});}}
else if(m.type==='shoot')shoot(ws,m);
else if(m.type==='parkour_death')parkourDeath(ws,m);
});ws.on('close',()=>{leaveRoom(ws);clients.delete(ws);for(const [other] of clients)send(other,{type:'player_leave',id:p.id});updateRooms();});});
server.listen(PORT,'0.0.0.0',()=>console.log(`Pen Parkour server listening on ${PORT}`));
