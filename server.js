const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer,WebSocket}=require('ws');
const GAME_VERSION='2.1';
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'25032011';
const PORT=Number(process.env.PORT)||8000,ROOT=__dirname;
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent((req.url||'/').split('?')[0]);const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');const file=path.resolve(ROOT,relative);if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html')){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
const wss=new WebSocketServer({server,maxPayload:16*1024}),clients=new Map(),rooms=new Map();let nextId=1,nextRoom=1;
let activeCart=null,nextCartId=1;
const broadcast=d=>{for(const sock of clients.keys())send(sock,d);};
function cartPacket(){return activeCart?{type:'cart_state',cart:{...activeCart}}:{type:'cart_removed'};}
function spawnCart(ws){
 const p=playerOf(ws),s=p?.state||{};
 if(activeCart?.driver){const old=[...clients.entries()].find(([,q])=>q.id===activeCart.driver);if(old){old[1].cartRide=false;send(old[0],{type:'cart_exited',x:activeCart.x,y:activeCart.y,z:activeCart.z,yaw:activeCart.yaw,vx:0,vz:0});}}
 activeCart={id:String(nextCartId++),x:Number(s.x)||0,y:Number(s.y)||0,z:(Number(s.z)||0)-2,yaw:Number(s.yaw)||0,speed:0,steer:0,driver:null,lastAt:Date.now()};
 broadcast(cartPacket());
}
// Shared simulation runs on the server clock, never on a player's animation loop.

const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<256*1024)ws.send(JSON.stringify(d));};
const playerOf=ws=>clients.get(ws),roomOf=ws=>{const p=playerOf(ws);return p?.roomId?rooms.get(p.roomId):null;};
const cleanLook=a=>{const o=[0,0,0,0];if(Array.isArray(a))for(let i=0;i<4;i++){const n=Math.floor(Number(a[i]));o[i]=Number.isFinite(n)?Math.max(0,Math.min(15,n)):0;}return o;};
const pub=p=>({id:p.id,name:p.name,state:p.state,look:p.look||[0,0,0,0]});
const safeEqual=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);};
function chatMessage(ws,m){
 const p=playerOf(ws);if(!p)return;const now=Date.now();
 if(now-(p.lastChatAt||0)<650){send(ws,{type:'chat_error',message:'Please wait a moment before sending another message.'});return;}
 let message=String(m.message||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,180);if(!message)return;
 const channel=m.channel==='room'?'room':'global';p.lastChatAt=now;
 const packet={type:'chat_message',channel,name:p.name,message,at:now};
 if(channel==='room'){const r=roomOf(ws);if(!r){send(ws,{type:'chat_error',message:'Join a room first to use Room chat.'});return;}sendRoom(r,packet);}
 else for(const [client] of clients)send(client,packet);
}
function adminCommand(ws,m){const p=playerOf(ws);if(!p||!p.isAdmin){send(ws,{type:'admin_result',ok:false,message:'Admin authentication required.'});return;}const command=String(m.command||''),targetName=String(m.target||'').trim().slice(0,24);if(command==='/fly'){p.adminFly=!p.adminFly;send(ws,{type:'admin_fly',enabled:p.adminFly});send(ws,{type:'admin_result',ok:true,message:p.adminFly?'Flight enabled.':'Flight disabled.'});return;}if(command==='/kill'){send(ws,{type:'admin_kill'});send(ws,{type:'admin_result',ok:true,message:'Elimination triggered for you.'});return;}if(command==='/cart'){spawnCart(ws);send(ws,{type:'admin_result',ok:true,message:'Drivable cart spawned. Walk up and press E to drive; Space exits.'});return;}if(command==='/kick'){if(!targetName){send(ws,{type:'admin_result',ok:false,message:'Enter a player name.'});return;}const found=[...clients.entries()].find(([sock,q])=>sock!==ws&&q.name.toLowerCase()===targetName.toLowerCase());if(!found){send(ws,{type:'admin_result',ok:false,message:'Player not found (name must match exactly).'});return;}const [targetSock,target]=found;send(targetSock,{type:'admin_kicked',message:'You were removed by an administrator.'});targetSock.close(4001,'Kicked by administrator');send(ws,{type:'admin_result',ok:true,message:`Kicked ${target.name}.`});return;}send(ws,{type:'admin_result',ok:false,message:'Unknown command.'});}

// Continuous parkour server.
function updateRooms(){for(const ws of clients.keys())send(ws,{type:'room_list',rooms:roomList()});}
function sendRoom(r,d){const packet=JSON.stringify(d);for(const ws of r.players)if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<128*1024)ws.send(packet);}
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
   sendRoom(r,{type:'player_leave',id:p.id});sendRoom(r,{type:'room_update',room:roomInfo(r)});
 }
 send(ws,{type:'room_left'});updateRooms();
}
function roomInfo(r){return{id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8};}
// Public room browser: list only joinable player-created parkour rooms.
// Room browser lists player-created parkour rooms.
function roomList(){
 return [...rooms.values()]
  .filter(r=>r.status==='waiting' && r.players.length<8)
  .map(r=>({id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8}));
}
function createRoom(ws,msg){const p=playerOf(ws);if(!p)return;if(p.roomId&&!rooms.has(p.roomId))p.roomId=null;if(p.roomId){send(ws,{type:'error',message:'Leave your current room before creating another.'});return;}const map=['sketch-yard','neon-plaza','rooftop-grid'].includes(msg.map)?msg.map:'sketch-yard';const mode='parkour';const id=String(nextRoom++);const r={id,mode,name:String(msg.name||`${p.name}'s room`).replace(/[<>\u0000-\u001f]/g,'').slice(0,24)||'New room',map,seed:1369946334,owner:ws,players:[ws],status:'waiting',worldClock:0,brokenGlass:new Set()};rooms.set(id,r);p.roomId=id;send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function joinRoom(ws,msg){const p=playerOf(ws),r=rooms.get(String(msg.roomId));if(p?.roomId&&!rooms.has(p.roomId))p.roomId=null;if(!p||p.roomId||!r||r.status!=='waiting'||r.players.length>=8){send(ws,{type:'error',message:p?.roomId?'Leave your current room first.':'That room is unavailable or full.'});return;}r.players.push(ws);p.roomId=r.id;sendRoom(r,{type:'room_update',room:roomInfo(r)});send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function spawnFor(r,ws){const i=Math.max(0,r.players.indexOf(ws));return{x:i%2?102:58,y:0,z:((Math.floor(i/2)%4)-1.5)*12,yaw:i%2?Math.PI/2:-Math.PI/2};}
function startRoom(ws){const r=roomOf(ws);if(!r||r.owner!==ws||r.status!=='waiting'||r.players.length<2){send(ws,{type:'error',message:'Only the room owner can start, and at least 2 players are required.'});return;}r.status='playing';r.startedAt=Date.now();r.emptySince=null;r.worldClock=0;const spawns=new Map();
 r.players.forEach((x,i)=>{const p=playerOf(x),index=r.players.indexOf(x),spawn=r.mode==='parkour'?{x:((index%4)-1.5)*1.15,y:0,z:0,yaw:0}:{...spawnFor(r,x)};spawns.set(x,spawn);p.spectator=false;p.checkpoint={...spawn,chunk:0};p.state={...spawn,pitch:0,slide:false,zip:false,climb:false,cartRide:false,mode:r.mode};});
 r.players.forEach(x=>{const p=playerOf(x),spawn=spawns.get(x);send(x,{type:'match_start',room:roomInfo(r),mode:r.mode,seed:r.seed,you:p.id,spawn,startedAt:r.startedAt,serverNow:Date.now()});});updateRooms();}

function parkourDeath(ws,msg){const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||msg.roomId!==r.id||p.spectator)return;p.spectator=true;p.state={...p.state,dead:true};if(!r.players.some(x=>{const q=playerOf(x);return q&&!q.spectator&&x.readyState===WebSocket.OPEN;}))r.emptySince=Date.now();send(ws,{type:'parkour_dead',roomId:r.id,reason:String(msg.reason||'Run over').slice(0,80)});sendRoom(r,{type:'player_spectate',id:p.id,name:p.name});leaveRoom(ws);}
function setCheckpoint(ws,m){
 const p=playerOf(ws),r=roomOf(ws);if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||m.roomId!==r.id||p.spectator)return;
 const n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):null;
 const x=n(m.x),y=n(m.y),z=n(m.z),chunk=Math.max(0,Math.min(100000,Math.floor(Number(m.chunk)||0)));
 if(x===null||y===null||z===null||!p.state)return;
 const d=Math.hypot(x-p.state.x,y-p.state.y,z-p.state.z);if(d>18)return;
 p.checkpoint={x,y,z,chunk};send(ws,{type:'checkpoint_saved',roomId:r.id,checkpoint:p.checkpoint});
}
function diedMsg(ws,m){const p=playerOf(ws),r=roomOf(ws),now=Date.now();if(!p||!r||r.status!=='playing'||now-(p.lastDied||0)<1200)return;p.lastDied=now;const cause=['spike','void','saw','laser','crush','fire','hurt'].includes(m.cause)?m.cause:'hurt',n=x=>Number.isFinite(Number(x))?Math.max(-10000,Math.min(10000,Number(x))):0;sendRoom(r,{type:'death_msg',id:p.id,name:p.name,cause,v:Math.floor(Math.random()*3),x:n(m.x),y:n(m.y),z:n(m.z),yaw:n(m.yaw),vx:Math.max(-80,Math.min(80,n(m.vx))),vy:Math.max(-80,Math.min(80,n(m.vy))),vz:Math.max(-80,Math.min(80,n(m.vz)))});}
function pushPlayer(ws,msg){
 const p=playerOf(ws),r=roomOf(ws),now=Date.now();
 if(!p||!r||r.status!=='playing'||r.mode!=='parkour'||msg.roomId!==r.id||p.spectator){send(ws,{type:'push_result',ok:false,remaining:0,message:'Push is only available inside a live co-op room.'});return;}
 const remaining=5000-(now-(p.lastPushAt||0));if(remaining>0){send(ws,{type:'push_result',ok:false,remaining,message:'Push cooldown'});return;}
 const targetWs=r.players.find(x=>playerOf(x)?.id===String(msg.targetId));const target=targetWs&&playerOf(targetWs);
 if(!targetWs||!target?.state||targetWs===ws||target.spectator){send(ws,{type:'push_result',ok:false,remaining:0,message:'Runner is no longer available.'});return;}
 const a=p.state,b=target.state,dx=(Number(b.x)||0)-(Number(a.x)||0),dz=(Number(b.z)||0)-(Number(a.z)||0),d=Math.hypot(dx,dz);
 if(d>4.5||Math.abs((Number(b.y)||0)-(Number(a.y)||0))>2.7){send(ws,{type:'push_result',ok:false,remaining:0,message:'Move closer to the runner.'});return;}
 const fx=-Math.sin(Number(a.yaw)||0),fz=-Math.cos(Number(a.yaw)||0),dot=d>.001?(dx*fx+dz*fz)/d:1;
 if(dot<-.2){send(ws,{type:'push_result',ok:false,remaining:0,message:'Face the runner to push.'});return;}
 p.lastPushAt=now;const nx=d>.001?dx/d:fx,nz=d>.001?dz/d:fz;
 send(targetWs,{type:'push_hit',fromName:p.name,vx:nx*18,vz:nz*18,vy:6.2});
 send(ws,{type:'push_result',ok:true,targetName:target.name,remaining:5000});
}



wss.on('connection',ws=>{const p={id:String(nextId++),name:'Runner',state:{x:0,y:0,z:0,yaw:0,pitch:0},roomId:null,lastSeen:Date.now(),spectator:false};clients.set(ws,p);send(ws,{type:'welcome',id:p.id,cart:activeCart,players:[...clients].filter(([x])=>x!==ws).map(([,q])=>pub(q)),rooms:roomList()});for(const [other,q] of clients)if(other!==ws)send(other,{type:'player_join',player:pub(p)});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;p.lastSeen=Date.now();
if(m.type==='admin_auth'){p.adminAuthAttempts=p.adminAuthAttempts||[];const now=Date.now();p.adminAuthAttempts=p.adminAuthAttempts.filter(t=>now-t<60000);if(p.adminAuthAttempts.length>=5){send(ws,{type:'admin_auth_result',ok:false,message:'Too many attempts. Wait one minute.'});return;}p.adminAuthAttempts.push(now);p.isAdmin=safeEqual(m.password,ADMIN_PASSWORD);send(ws,{type:'admin_auth_result',ok:p.isAdmin,message:p.isAdmin?'Admin access granted.':'Incorrect password.'});}
else if(m.type==='admin_cmd')adminCommand(ws,m);
else if(m.type==='chat')chatMessage(ws,m);
else if(m.type==='join'){p.name=String(m.name||'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16)||'Runner';if(Array.isArray(m.look))p.look=cleanLook(m.look);if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='state'&&m.state&&typeof m.state==='object'&&(!p.lastStateAt||Date.now()-p.lastStateAt>=45)){p.lastStateAt=Date.now();const s=m.state,n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):0;if(!p.cartRide)p.state={x:n(s.x),y:n(s.y),z:n(s.z),yaw:n(s.yaw),pitch:n(s.pitch),vx:n(s.vx),vy:n(s.vy),vz:n(s.vz),ground:s.ground!==false,slide:!!s.slide,zip:!!s.zip,climb:!!s.climb,sprint:!!s.sprint,eye:n(s.eye),dip:n(s.dip),roll:n(s.roll),dance:!!s.dance,dead:!!s.dead,cartRide:!!p.cartRide,mode:'parkour'};if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='cart_enter'){
 if(!activeCart){send(ws,{type:'cart_error',message:'No cart is spawned.'});}
 else if(activeCart.driver&&activeCart.driver!==p.id){send(ws,{type:'cart_error',message:'Someone is already driving.'});}
 else if(Math.hypot((p.state?.x||0)-activeCart.x,(p.state?.z||0)-activeCart.z)>6){send(ws,{type:'cart_error',message:'Move closer to the cart.'});}
 else{activeCart.driver=p.id;p.cartRide=true;p.state={...p.state,x:activeCart.x,y:activeCart.y+.45,z:activeCart.z,yaw:activeCart.yaw,vx:0,vy:0,vz:0,ground:true,cartRide:true};send(ws,{type:'cart_entered',cart:{...activeCart}});broadcast(cartPacket());for(const [other] of clients)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}
 }
 else if(m.type==='cart_exit'){
 if(activeCart?.driver===p.id){p.cartRide=false;const c=activeCart;c.driver=null;const vx=-Math.sin(c.yaw)*c.speed,vz=-Math.cos(c.yaw)*c.speed;p.state={...p.state,x:c.x,y:c.y+.45,z:c.z,yaw:c.yaw,vx,vy:3.2,vz,ground:false,cartRide:false};send(ws,{type:'cart_exited',x:c.x,y:c.y,z:c.z,yaw:c.yaw,vx,vz});broadcast(cartPacket());for(const [other] of clients)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}
 }
 else if(m.type==='cart_drive'&&activeCart?.driver===p.id){
 const now=Date.now(),dt=Math.max(.02,Math.min(.15,(now-(activeCart.lastAt||now))/1000));
 const n=(v,lo,hi)=>Number.isFinite(Number(v))?Math.max(lo,Math.min(hi,Number(v))):0;
 const x=n(m.x,-10000,10000),y=n(m.y,-10000,10000),z=n(m.z,-10000,10000),yaw=n(m.yaw,-100000,100000),speed=n(m.speed,-14,18);
 const dx=x-activeCart.x,dy=y-activeCart.y,dz=z-activeCart.z,dist=Math.hypot(dx,dz);
 // Driver predicts terrain contact locally; server bounds the movement and replicates one shared state.
 if(dist>Math.max(2.2,Math.abs(speed)*dt*2.1+1.1)||Math.abs(dy)>1.45)return;
 activeCart.x=x;activeCart.y=y;activeCart.z=z;activeCart.yaw=yaw;activeCart.speed=speed;activeCart.lastAt=now;
 p.state={...p.state,x,y:y+.45,z,yaw,vx:-Math.sin(yaw)*speed,vy:0,vz:-Math.cos(yaw)*speed,ground:true,cartRide:true};
 broadcast(cartPacket());for(const [other] of clients)if(other!==ws)send(other,{type:'player_state',player:pub(p)});
 }
 else if(m.type==='glass_break'){
 const r=roomOf(ws),id=String(m.id||'').slice(0,64);
 if(r&&r.status==='playing'&&r.mode==='parkour'&&m.roomId===r.id&&/^\d+:\d+:-?1$/.test(id)&&!r.brokenGlass.has(id)){
   r.brokenGlass.add(id);sendRoom(r,{type:'glass_broken',roomId:r.id,id});
 }
 }
 else if(m.type==='get_rooms')send(ws,{type:'room_list',rooms:roomList()});
else if(m.type==='create_room')createRoom(ws,m);
else if(m.type==='join_room')joinRoom(ws,m);
else if(m.type==='start_room')startRoom(ws);
else if(m.type==='leave_room')leaveRoom(ws);
else if(m.type==='parkour_death')parkourDeath(ws,m);
else if(m.type==='checkpoint')setCheckpoint(ws,m);
else if(m.type==='push_request')pushPlayer(ws,m);
else if(m.type==='died')diedMsg(ws,m);
});ws.on('close',()=>{if(activeCart?.driver===p.id){activeCart.driver=null;p.cartRide=false;broadcast(cartPacket());}leaveRoom(ws);clients.delete(ws);for(const [other] of clients)send(other,{type:'player_leave',id:p.id});updateRooms();});});

// No enemy or combat simulation exists in the co-op server.
setInterval(()=>{for(const [id,r] of rooms){if(!r.players.length){rooms.delete(id);continue;}if(r.status==='playing'&&r.emptySince&&Date.now()-r.emptySince>60000){sendRoom(r,{type:'room_end',reason:'Room closed because every runner finished or left.'});for(const ws of r.players){const p=playerOf(ws);if(p)p.roomId=null;}rooms.delete(id);}}updateRooms();},15000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Pen Parkour v${GAME_VERSION} server listening on ${PORT}`));
