const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const PORT=Number(process.env.PORT)||8000,ROOT=__dirname;
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent((req.url||'/').split('?')[0]);const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');const file=path.resolve(ROOT,relative);if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html')){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
const wss=new WebSocketServer({server,maxPayload:16*1024}),clients=new Map(),rooms=new Map();let nextId=1,nextRoom=1;
// Shared simulation runs on the server clock, never on a player's animation loop.
const WORLD_TICK=50,WORLD_BROADCAST=100;let lastWorldBroadcast=Date.now();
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
   if(!r.players.some(x=>{const q=playerOf(x);return q&&!q.spectator&&x.readyState===WebSocket.OPEN;}))r.emptySince=Date.now();
   sendRoom(r,{type:'player_leave',id:p.id});if(wasOwner)sendRoom(r,{type:'host_changed',hostId:playerOf(r.owner)?.id||null});
 }
 else {if(wasOwner)r.owner=r.players[0];sendRoom(r,{type:'room_update',room:roomInfo(r)});}
 updateRooms();
}
function roomInfo(r){return{id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8};}
function createRoom(ws,msg){const p=playerOf(ws);if(!p)return;if(p.roomId){send(ws,{type:'error',message:'Leave your current room before creating another.'});return;}const map=['sketch-yard','neon-plaza','rooftop-grid'].includes(msg.map)?msg.map:'sketch-yard';const mode=msg.mode==='parkour'?'parkour':'arena';const id=String(nextRoom++);const r={id,mode,name:String(msg.name||`${p.name}'s room`).replace(/[<>\u0000-\u001f]/g,'').slice(0,24)||'New room',map,seed:1369946334,owner:ws,players:[ws],status:'waiting',scores:new Map(),lastShot:new Map(),worldEnemies:new Map(),worldClock:0};rooms.set(id,r);p.roomId=id;send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function joinRoom(ws,msg){const p=playerOf(ws),r=rooms.get(String(msg.roomId));if(!p||p.roomId||!r||r.status!=='waiting'||r.players.length>=8){send(ws,{type:'error',message:p?.roomId?'Leave your current room first.':'That room is unavailable or full.'});return;}r.players.push(ws);p.roomId=r.id;sendRoom(r,{type:'room_update',room:roomInfo(r)});send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function spawnFor(r,ws){const i=Math.max(0,r.players.indexOf(ws));return{x:i%2?102:58,y:0,z:((Math.floor(i/2)%4)-1.5)*12,yaw:i%2?Math.PI/2:-Math.PI/2};}
function startRoom(ws){const r=roomOf(ws);if(!r||r.owner!==ws||r.status!=='waiting'||r.players.length<2){send(ws,{type:'error',message:'Only the room owner can start, and at least 2 players are required.'});return;}r.status='playing';r.startedAt=Date.now();r.emptySince=null;r.worldClock=0;r.worldEnemies=new Map();r.scores=new Map();r.deaths=new Map();r.hp=new Map();r.players.forEach(x=>{const p=playerOf(x);r.scores.set(p.id,0);r.deaths.set(p.id,0);r.hp.set(p.id,100);});const spawns=new Map();
 r.players.forEach((x,i)=>{const p=playerOf(x),index=r.players.indexOf(x),spawn=r.mode==='parkour'?{x:((index%4)-1.5)*1.15,y:0,z:0,yaw:0}:{...spawnFor(r,x)};spawns.set(x,spawn);p.spectator=false;p.state={...spawn,pitch:0,slide:false,zip:false,climb:false,mode:r.mode};});
 r.players.forEach(x=>{const p=playerOf(x),spawn=spawns.get(x);send(x,{type:'match_start',room:roomInfo(r),mode:r.mode,seed:r.seed,you:p.id,spawn,startedAt:r.startedAt,serverNow:Date.now(),stats:{kills:0,deaths:0,hp:100}});});updateRooms();}

function parkourDeath(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||msg.roomId!==r.id||p.spectator)return;p.spectator=true;p.state={...p.state,dead:true};if(!r.players.some(x=>{const q=playerOf(x);return q&&!q.spectator&&x.readyState===WebSocket.OPEN;}))r.emptySince=Date.now();send(ws,{type:'parkour_dead',roomId:r.id,reason:String(msg.reason||'Run over').slice(0,80)});sendRoom(r,{type:'player_spectate',id:p.id,name:p.name});}

function shoot(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||msg.roomId!==r.id)return;const melee=Number(msg.weapon)===0,now=Date.now(),cooldown=melee?420:180;if(now-(r.lastShot.get(p.id)||0)<cooldown)return;r.lastShot.set(p.id,now);const s=p.state;if(!s)return;const yaw=Number(s.yaw)||0,pitch=Number(s.pitch)||0,c=Math.cos(pitch),dx=-Math.sin(yaw)*c,dy=Math.sin(pitch),dz=-Math.cos(yaw)*c;let best=null,bestT=melee?3.2:42;
for(const other of r.players){if(other===ws)continue;const q=playerOf(other);if(!q?.state)continue;const tx=q.state.x-s.x,ty=(q.state.y||0)+1.05-((s.y||0)+1.45),tz=q.state.z-s.z;const along=tx*dx+ty*dy+tz*dz;if(along<0||along>bestT)continue;const side=Math.hypot(tx-dx*along,ty-dy*along,tz-dz*along);if(side<(melee?1.35:.9)){best=q;bestT=along;}}
if(!best)return;const damage=melee?38:34,hp=Math.max(0,(r.hp.get(best.id)??100)-damage);r.hp.set(best.id,hp);const targetWs=r.players.find(x=>playerOf(x)?.id===best.id);let eliminated=false,killerName=p.name;if(hp<=0){eliminated=true;r.scores.set(p.id,(r.scores.get(p.id)||0)+1);r.deaths.set(best.id,(r.deaths.get(best.id)||0)+1);r.hp.set(best.id,100);}
const scores=Object.fromEntries(r.scores),deaths=Object.fromEntries(r.deaths),respawn=eliminated?{[best.id]:spawnFor(r,targetWs)}:{};sendRoom(r,{type:'score_update',scores,deaths,hp:Object.fromEntries(r.hp),scorer:p.id,target:best.id,damage,eliminated,killerName,targetName:best.name,respawn});if(eliminated){const target=playerOf(targetWs);if(target)target.state={...target.state,...respawn[best.id]};}}
wss.on('connection',ws=>{const p={id:String(nextId++),name:'Runner',state:{x:0,y:0,z:0,yaw:0,pitch:0},roomId:null,lastSeen:Date.now(),spectator:false};clients.set(ws,p);send(ws,{type:'welcome',id:p.id,players:[...clients].filter(([x])=>x!==ws).map(([,q])=>pub(q)),rooms:roomList()});for(const [other,q] of clients)if(other!==ws)send(other,{type:'player_join',player:pub(p)});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;p.lastSeen=Date.now();
if(m.type==='join'){p.name=String(m.name||'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16)||'Runner';if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='state'&&m.state&&typeof m.state==='object'){const s=m.state,n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):0;p.state={x:n(s.x),y:n(s.y),z:n(s.z),yaw:n(s.yaw),pitch:n(s.pitch),vx:n(s.vx),vy:n(s.vy),vz:n(s.vz),ground:s.ground!==false,slide:!!s.slide,zip:!!s.zip,climb:!!s.climb,sprint:!!s.sprint,attack:!!s.attack,weapon:Number(s.weapon)===1?1:0,eye:n(s.eye),dip:n(s.dip),mode:s.mode==='pvp'?'pvp':'parkour'};if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='get_rooms')send(ws,{type:'room_list',rooms:roomList()});
else if(m.type==='create_room')createRoom(ws,m);
else if(m.type==='join_room')joinRoom(ws,m);
else if(m.type==='start_room')startRoom(ws);
else if(m.type==='leave_room')leaveRoom(ws);
else if(m.type==='world_register'){const r=roomOf(ws);if(r&&r.status==='playing'&&m.roomId===r.id){const incoming=Array.isArray(m.enemies)?m.enemies.slice(0,180):[];for(const e of incoming){const id=String(e.id||'').slice(0,80);if(!id||r.worldEnemies.has(id))continue;const x=Number(e.x)||0,y=Number(e.y)||0,z=Number(e.z)||0,b=e.b||{};r.worldEnemies.set(id,{id,x,y,z,hp:150,dead:false,yaw:0,st:'i',t:0,dir:Number(e.dir)||1,ph:0,legL:0,legR:0,armL:0,armR:0,kb:0,attackCd:0,hitCd:0,b:{x0:Number.isFinite(+b.x0)?+b.x0:x-2.6,x1:Number.isFinite(+b.x1)?+b.x1:x+2.6,z0:Number.isFinite(+b.z0)?+b.z0:z-5,z1:Number.isFinite(+b.z1)?+b.z1:z+5}});}}}
else if(m.type==='enemy_hit'){const r=roomOf(ws),p=playerOf(ws);if(r&&r.status==='playing'&&m.roomId===r.id&&p){const e=r.worldEnemies.get(String(m.enemyId||'').slice(0,80));if(e&&!e.dead){const power=Math.max(0,Math.min(30,Number(m.power)||0));e.hp=Math.max(0,e.hp-Math.round(12+power*2.2));e.kb=.22;if(e.hp<=0){e.dead=true;e.st='d';}sendRoom(r,{type:'world_snapshot',roomId:r.id,clock:r.worldClock,enemies:[...r.worldEnemies.values()].slice(-180)});}}}
else if(m.type==='npc_damage'){const r=roomOf(ws),target=String(m.targetId||'');if(r&&r.status==='playing'&&m.roomId===r.id){const targetWs=r.players.find(x=>playerOf(x)?.id===target),tp=targetWs&&playerOf(targetWs);if(tp&&!tp.spectator)send(targetWs,{type:'npc_damage',roomId:r.id,damage:Math.max(0,Math.min(35,Number(m.damage)||0))});}}
else if(m.type==='shoot')shoot(ws,m);
else if(m.type==='parkour_death')parkourDeath(ws,m);
});ws.on('close',()=>{leaveRoom(ws);clients.delete(ws);for(const [other] of clients)send(other,{type:'player_leave',id:p.id});updateRooms();});});

function simulateWorld(){
 const now=Date.now(),dt=Math.min(.1,Math.max(.01,WORLD_TICK/1000));
 for(const r of rooms.values()){
  if(r.status!=='playing')continue;
  r.worldClock=(now-r.startedAt)/1000;
  const players=r.players.map(ws=>({ws,p:playerOf(ws)})).filter(q=>q.p?.state&&!q.p.spectator);if(players.length)r.emptySince=null;
  for(const e of r.worldEnemies.values()){
   if(e.dead)continue;
   e.attackCd=Math.max(0,e.attackCd-dt);e.hitCd=Math.max(0,e.hitCd-dt);
   let target=null,best=Infinity;
   for(const q of players){const s=q.p.state,d=Math.hypot((s.x||0)-e.x,(s.z||0)-e.z);if(d<best&&Math.abs((s.y||0)-e.y)<3){best=d;target=q;}}
   if(!target)continue;
   const s=target.p.state,dx=(s.x||0)-e.x,dz=(s.z||0)-e.z,d=Math.hypot(dx,dz)||1,near=d<18;
   e.yaw=Math.atan2(dx,dz);
   if(e.kb>0){e.kb=Math.max(0,e.kb-dt);e.x-=dx/d*5*dt;e.z-=dz/d*5*dt;}
   else if(near&&d>2.5){const speed=4.2;e.x+=dx/d*speed*dt;e.z+=dz/d*speed*dt;e.ph+=dt*speed*3;e.legL=Math.sin(e.ph)*.8;e.legR=-e.legL;e.armL=-e.legL*.7;e.armR=3.1;}
   else if(near&&e.attackCd<=0){e.attackCd=1.05;send(target.ws,{type:'npc_damage',roomId:r.id,damage:28});}
   else if(!near){e.x+=e.dir*1.2*dt;if(e.x<e.b.x0||e.x>e.b.x1)e.dir=-e.dir;e.ph+=dt*3;e.legL=Math.sin(e.ph)*.3;e.legR=-e.legL;}
   e.x=Math.max(e.b.x0,Math.min(e.b.x1,e.x));e.z=Math.max(e.b.z0,Math.min(e.b.z1,e.z));e.vx=(e.x-oldX)/dt;e.vz=(e.z-oldZ)/dt;
   e.x=Math.max(e.b.x0,Math.min(e.b.x1,e.x));e.z=Math.max(e.b.z0,Math.min(e.b.z1,e.z));e.vx=(e.x-oldX)/dt;e.vz=(e.z-oldZ)/dt;
  }
 }
 if(now-lastWorldBroadcast>=WORLD_BROADCAST){lastWorldBroadcast=now;for(const r of rooms.values())if(r.status==='playing')sendRoom(r,{type:'world_snapshot',roomId:r.id,clock:r.worldClock,enemies:[...r.worldEnemies.values()].slice(-180)});}
}
setInterval(simulateWorld,WORLD_TICK);
setInterval(()=>{for(const [id,r] of rooms){if(!r.players.length){rooms.delete(id);continue;}if(r.status==='playing'&&r.emptySince&&Date.now()-r.emptySince>60000){sendRoom(r,{type:'room_end',reason:'Room closed because every runner finished or left.'});for(const ws of r.players){const p=playerOf(ws);if(p)p.roomId=null;}rooms.delete(id);}}updateRooms();},15000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Pen Parkour server listening on ${PORT}`));
