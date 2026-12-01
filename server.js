const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer,WebSocket}=require('ws');
const GAME_VERSION='1.48';
const ADMIN_PASSWORD=process.env.ADMIN_PASSWORD||'25032011';
const PORT=Number(process.env.PORT)||8000,ROOT=__dirname;
const server=http.createServer((req,res)=>{const pathname=decodeURIComponent((req.url||'/').split('?')[0]);const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');const file=path.resolve(ROOT,relative);if(!file.startsWith(ROOT+path.sep)&&file!==path.join(ROOT,'index.html')){res.writeHead(403);return res.end('Forbidden');}fs.readFile(file,(err,data)=>{if(err){res.writeHead(404);return res.end('Not found');}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});});
const wss=new WebSocketServer({server,maxPayload:16*1024}),clients=new Map(),rooms=new Map();let nextId=1,nextRoom=1;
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
function adminCommand(ws,m){const p=playerOf(ws);if(!p||!p.isAdmin){send(ws,{type:'admin_result',ok:false,message:'Admin authentication required.'});return;}const command=String(m.command||''),targetName=String(m.target||'').trim().slice(0,24);if(command==='/fly'){p.adminFly=!p.adminFly;send(ws,{type:'admin_fly',enabled:p.adminFly});send(ws,{type:'admin_result',ok:true,message:p.adminFly?'Flight enabled.':'Flight disabled.'});return;}if(command==='/kill'){send(ws,{type:'admin_kill'});send(ws,{type:'admin_result',ok:true,message:'Elimination triggered for you.'});return;}if(command==='/kick'){if(!targetName){send(ws,{type:'admin_result',ok:false,message:'Enter a player name.'});return;}const found=[...clients.entries()].find(([sock,q])=>sock!==ws&&q.name.toLowerCase()===targetName.toLowerCase());if(!found){send(ws,{type:'admin_result',ok:false,message:'Player not found (name must match exactly).'});return;}const [targetSock,target]=found;send(targetSock,{type:'admin_kicked',message:'You were removed by an administrator.'});targetSock.close(4001,'Kicked by administrator');send(ws,{type:'admin_result',ok:true,message:`Kicked ${target.name}.`});return;}send(ws,{type:'admin_result',ok:false,message:'Unknown command.'});}

// ---------------- shared 3D minigame party mode ----------------
const MGS=[
 ['cart','Cart Downhill',62],['lava','Rising Danger',90],['tiles','Falling Tiles',55],['sumo','Sumo',55]
];
const mgPlayers=r=>r.players.map(ws=>playerOf(ws)).filter(Boolean);
const mgInit=p=>{p.mgReady=true;p.mgScore=null;p.mgPts=0;p.mgInput={x:0,z:0,jump:false,push:false};p.mgPos={x:0,y:1,z:0,vx:0,vy:0,vz:0};p.mgAlive=true;p.mgLastPush=0;};
function mgSync(r){const m=r.mg,now=Date.now(),ps=mgPlayers(r);sendRoom(r,{type:'mg_state',phase:m.phase,round:m.round,left:Math.max(0,m.endsAt-now),game:m.game,seed:m.seed,players:ps.map(p=>({id:p.id,name:p.name,look:p.look||[0,0,0,0],pts:p.mgPts||0,ready:true,in:m.phase==='play'&&p.mgAlive,done:p.mgScore!=null,alive:p.mgAlive,pos:p.mgPos||{x:0,y:1,z:0}})),world:m.world||{},results:m.results||[]});}
function mgEnter(r,phase,ms){r.mg.phase=phase;r.mg.endsAt=Date.now()+ms;mgSync(r);}
function mgResetWorld(r){const m=r.mg;m.world={lava:0,tiles:{},obstacles:[],winner:null};for(const ws of r.players){const p=playerOf(ws);if(!p)continue;mgInit(p);if(m.game==='cart')p.mgPos={x:(Math.random()-.5)*3,y:1,z:27,vx:0,vy:0,vz:-2};else if(m.game==='sumo')p.mgPos={x:(Math.random()-.5)*5,y:1,z:(Math.random()-.5)*5,vx:0,vy:0,vz:0};else p.mgPos={x:(Math.random()-.5)*5,y:1,z:(Math.random()-.5)*5,vx:0,vy:0,vz:0};}}
function mgStartRound(r){const m=r.mg;m.round++;const pool=MGS.map(g=>g[0]).filter(id=>id!==m.last);const g=pool[Math.floor(Math.random()*pool.length)];m.game=g;m.last=g;m.seed=Math.floor(Math.random()*2147483000)+1;m.results=[];mgResetWorld(r);mgEnter(r,'intro',3000);}
function mgFinish(r,winner,reason='winner'){const m=r.mg;if(m.phase!=='play')return;m.world.winner=winner||null;const ps=mgPlayers(r);for(const p of ps){const won=p.id===winner;p.mgScore=won?1:0;p.mgPts=(p.mgPts||0)+(won?5:0);p.mgAlive=false;}m.results=ps.map(p=>({id:p.id,name:p.name,score:p.mgScore,rank:p.id===winner?0:1,gain:p.id===winner?5:0,total:p.mgPts||0})).sort((a,b)=>a.rank-b.rank);mgEnter(r,'results',6000);}
function mgTick(r){const m=r.mg,now=Date.now(),ps=mgPlayers(r);if(!ps.length)return;
 if(m.phase==='lobby'){
  // The lobby is playable: use the same shared character positions while waiting for the next round.
  for(const p of ps){const q=p.mgPos||{x:0,y:1,z:0,vx:0,vy:0,vz:0},i=p.mgInput||{};q.vx+=(Math.max(-1,Math.min(1,i.x||0))*7-q.vx)*.22;q.vz+=(Math.max(-1,Math.min(1,i.z||0))*7-q.vz)*.22;q.vy-=18*.05;if(i.jump&&p.mgWasJump!==true&&q.y<=1.05)q.vy=7;p.mgWasJump=!!i.jump;q.x+=q.vx*.05;q.z+=q.vz*.05;q.y+=q.vy*.05;if(q.y<1){q.y=1;q.vy=0;}q.x=Math.max(-18,Math.min(18,q.x));q.z=Math.max(-18,Math.min(18,q.z));p.mgPos=q;}
  if(now>=m.endsAt){if(ps.length>=2)mgStartRound(r);else{m.endsAt=now+10000;mgSync(r);}}
 }
 else if(m.phase==='intro'){if(now>=m.endsAt)mgEnter(r,'play',15000);}
 else if(m.phase==='play'){
  const w=m.world,dt=.05;
  for(const p of ps){if(!p.mgAlive)continue;const q=p.mgPos||{x:0,y:1,z:0,vx:0,vy:0,vz:0},i=p.mgInput||{};
   if(m.game==='cart'){
    q.vx+=(Math.max(-1,Math.min(1,i.x||0))*17-q.vx)*.09;q.vz-=.9*dt*8;q.vz=Math.max(-30,Math.min(-5,q.vz));
    q.x+=q.vx*dt;q.z+=q.vz*dt;q.y=1;
    if(Math.abs(q.x)>7){q.x=Math.sign(q.x)*7;q.vx*=-.45;}
    // Track hazards: rocks deflect carts; boost pads accelerate them.
    const rz=[16,7,-3,-14,-25],rx=[-2.5,2.8,-1.5,2.4,-2.8];
    for(let k=0;k<rz.length;k++)if(Math.abs(q.z-rz[k])<1.2&&Math.abs(q.x-rx[k])<1.35){q.vx+=(q.x<rx[k]?-1:1)*9;q.vz*=.72;}
    for(const padz of [11,-8,-29])if(Math.abs(q.z-padz)<.9&&Math.abs(q.x)<5)q.vz=Math.max(-34,q.vz-6);
    for(const other of ps){if(other===p||!other.mgAlive)continue;const o=other.mgPos;if(Math.hypot(q.x-o.x,q.z-o.z)<1.6){q.vx+=(q.x-o.x)*5;q.vz-=1.8;o.vx+=(o.x-q.x)*5;}}
    if(q.z<-48){mgFinish(r,p.id);break;}
   }else if(m.game==='lava'){
    const speed=6.5;q.vx+=(Math.max(-1,Math.min(1,i.x||0))*speed-q.vx)*.18;q.vz+=(Math.max(-1,Math.min(1,i.z||0))*speed-q.vz)*.18;
    q.vy-=19*dt;if(i.jump&&p.mgWasJump!==true&&q.y<=Math.max(1,q.floorY||1)+.12)q.vy=8.5;p.mgWasJump=!!i.jump;
    q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;
    // platforms at increasing heights, simple landings and edge bounds
    const platforms=[[-5,0,0,4,4], [4,0,4,4,4],[-3,0,8,3,3],[3,0,12,3,3],[-2,0,16,3,3],[3,0,20,4,4]];
    let floor=1;for(const [x,_,z,ww,dd] of platforms){const top=2.1+platforms.indexOf(platforms.find(v=>v[0]===x&&v[2]===z))*.85;if(Math.abs(q.x-x)<ww/2&&Math.abs(q.z-z)<dd/2&&q.y>=top-.25&&q.y<top+1.2&&q.vy<=0)floor=Math.max(floor,top);}
    if(q.y<floor){q.y=floor;q.vy=0;}q.floorY=floor;q.x=Math.max(-10,Math.min(10,q.x));q.z=Math.max(-5,Math.min(24,q.z));
    w.lava=Math.min(22,w.lava+dt*.24);if(q.y<w.lava+.7){p.mgAlive=false;p.mgScore=0;}
   }else if(m.game==='tiles'){
    q.vx+=(Math.max(-1,Math.min(1,i.x||0))*7-q.vx)*.2;q.vz+=(Math.max(-1,Math.min(1,i.z||0))*7-q.vz)*.2;q.vy-=18*dt;if(i.jump&&p.mgWasJump!==true&&q.y<1.15)q.vy=7.5;p.mgWasJump=!!i.jump;q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;if(q.y<1){q.y=1;q.vy=0;}q.x=Math.max(-8,Math.min(8,q.x));q.z=Math.max(-8,Math.min(8,q.z));
    const tx=Math.floor((q.x+8)/2),tz=Math.floor((q.z+8)/2),key=tx+','+tz;if(tx>=0&&tx<8&&tz>=0&&tz<8){if(!w.tiles[key])w.tiles[key]=now+1000;else if(w.tiles[key]<now){p.mgAlive=false;p.mgScore=0;}}
   }else if(m.game==='sumo'){
    q.vx+=(Math.max(-1,Math.min(1,i.x||0))*8-q.vx)*.12;q.vz+=(Math.max(-1,Math.min(1,i.z||0))*8-q.vz)*.12;q.x+=q.vx*dt;q.z+=q.vz*dt;q.vx*=.985;q.vz*=.985;
    if(i.push&&now-(p.mgLastPush||0)>=1000){p.mgLastPush=now;for(const o of ps){if(o===p||!o.mgAlive)continue;const v=o.mgPos,dx=v.x-q.x,dz=v.z-q.z,d=Math.hypot(dx,dz);if(d<3.2){const k=(3.2-d)/3.2;v.vx+=(dx/(d||1))*7*k;v.vz+=(dz/(d||1))*7*k;}}}
    const d=Math.hypot(q.x,q.z);if(d>9.1){p.mgAlive=false;p.mgScore=0;}
   }
   p.mgPos=q;
  }
  if(m.game==='lava'||m.game==='tiles'||m.game==='sumo'){const alive=ps.filter(p=>p.mgAlive);if(alive.length===1)mgFinish(r,alive[0].id);else if(alive.length===0){const winner=m.game==='lava'?ps.slice().sort((a,b)=>(b.mgPos?.y||0)-(a.mgPos?.y||0))[0]?.id:null;mgFinish(r,winner,'draw');}}
  if(now>=m.endsAt&&m.phase==='play'){const alive=ps.filter(p=>p.mgAlive);let win=null;if(alive.length===1)win=alive[0].id;else if(m.game==='cart')win=alive.slice().sort((a,b)=>(a.mgPos?.z||0)-(b.mgPos?.z||0))[0]?.id||null;else if(m.game==='lava')win=alive.slice().sort((a,b)=>(b.mgPos?.y||0)-(a.mgPos?.y||0))[0]?.id||null;else if(alive.length)win=alive.slice().sort((a,b)=>(b.mgPos?.y||0)-(a.mgPos?.y||0))[0].id;mgFinish(r,win,'timeout');}
 }
 else if(m.phase==='results'){if(now>=m.endsAt){m.world={lava:0,tiles:{},obstacles:[],winner:null};mgPlayers(r).forEach((p,i)=>{p.mgAlive=true;p.mgScore=null;p.mgInput={x:0,z:0,jump:false,push:false};p.mgPos={x:((i%4)-1.5)*2,y:1,z:0,vx:0,vy:0,vz:0};});mgEnter(r,'lobby',30000);}}
 if(now-(m.lastSync||0)>90){m.lastSync=now;mgSync(r);}
}
const mgRoomOf=ws=>{const r=roomOf(ws);return r&&r.mode==='minigame'?r:null;};
function mgQuick(ws){const p=playerOf(ws);if(!p)return;if(p.roomId&&!rooms.has(p.roomId))p.roomId=null;if(p.roomId){send(ws,{type:'error',message:'Leave your current room first.'});return;}
 let r=[...rooms.values()].find(x=>x.mode==='minigame'&&x.players.length<8);
 if(!r){const id=String(nextRoom++);r={id,mode:'minigame',name:'Minigame Lobby',map:'sketch-yard',seed:1,owner:ws,players:[],status:'waiting',worldClock:0,mg:{phase:'lobby',endsAt:Date.now()+30000,options:[],game:null,seed:1,round:0,last:null,results:[],world:{lava:0,tiles:{}}}};rooms.set(id,r);}
 r.players.push(ws);p.roomId=r.id;mgInit(p);p.mgPos={x:((r.players.length-1)%4-1.5)*2,y:1,z:0,vx:0,vy:0,vz:0};send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});mgSync(r);updateRooms();}
function roomList(){return [...rooms.values()].filter(r=>r.status==='waiting').map(r=>({id:r.id,name:r.name,map:r.map,mode:r.mode,players:r.players.length,max:8,ownerName:playerOf(r.owner)?.name||'Host'}));}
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
   sendRoom(r,{type:'room_update',room:roomInfo(r)});if(r.mode==='minigame')mgSync(r);
 }
 send(ws,{type:'room_left'});updateRooms();
}
function roomInfo(r){return{id:r.id,name:r.name,map:r.map,mode:r.mode,status:r.status,ownerId:playerOf(r.owner)?.id,players:r.players.map(ws=>pub(playerOf(ws))),max:8};}
function createRoom(ws,msg){const p=playerOf(ws);if(!p)return;if(p.roomId&&!rooms.has(p.roomId))p.roomId=null;if(p.roomId){send(ws,{type:'error',message:'Leave your current room before creating another.'});return;}const map=['sketch-yard','neon-plaza','rooftop-grid'].includes(msg.map)?msg.map:'sketch-yard';const mode='parkour';const id=String(nextRoom++);const r={id,mode,name:String(msg.name||`${p.name}'s room`).replace(/[<>\u0000-\u001f]/g,'').slice(0,24)||'New room',map,seed:1369946334,owner:ws,players:[ws],status:'waiting',worldClock:0};rooms.set(id,r);p.roomId=id;send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});updateRooms();}
function joinRoom(ws,msg){const p=playerOf(ws),r=rooms.get(String(msg.roomId));if(p?.roomId&&!rooms.has(p.roomId))p.roomId=null;if(!p||p.roomId||!r||r.status!=='waiting'||r.players.length>=8){send(ws,{type:'error',message:p?.roomId?'Leave your current room first.':'That room is unavailable or full.'});return;}r.players.push(ws);p.roomId=r.id;if(r.mode==='minigame'){mgInit(p);p.mgPos={x:((r.players.length-1)%4-1.5)*2,y:1,z:0,vx:0,vy:0,vz:0};}sendRoom(r,{type:'room_update',room:roomInfo(r)});send(ws,{type:'room_joined',room:roomInfo(r),you:p.id});if(r.mode==='minigame')mgSync(r);updateRooms();}
function spawnFor(r,ws){const i=Math.max(0,r.players.indexOf(ws));return{x:i%2?102:58,y:0,z:((Math.floor(i/2)%4)-1.5)*12,yaw:i%2?Math.PI/2:-Math.PI/2};}
function startRoom(ws){const r=roomOf(ws);if(r&&r.mode==='minigame')return;if(!r||r.owner!==ws||r.status!=='waiting'||r.players.length<2){send(ws,{type:'error',message:'Only the room owner can start, and at least 2 players are required.'});return;}r.status='playing';r.startedAt=Date.now();r.emptySince=null;r.worldClock=0;const spawns=new Map();
 r.players.forEach((x,i)=>{const p=playerOf(x),index=r.players.indexOf(x),spawn=r.mode==='parkour'?{x:((index%4)-1.5)*1.15,y:0,z:0,yaw:0}:{...spawnFor(r,x)};spawns.set(x,spawn);p.spectator=false;p.checkpoint={...spawn,chunk:0};p.state={...spawn,pitch:0,slide:false,zip:false,climb:false,mode:r.mode};});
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



wss.on('connection',ws=>{const p={id:String(nextId++),name:'Runner',state:{x:0,y:0,z:0,yaw:0,pitch:0},roomId:null,lastSeen:Date.now(),spectator:false};clients.set(ws,p);send(ws,{type:'welcome',id:p.id,players:[...clients].filter(([x])=>x!==ws).map(([,q])=>pub(q)),rooms:roomList()});for(const [other,q] of clients)if(other!==ws)send(other,{type:'player_join',player:pub(p)});
ws.on('message',raw=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;p.lastSeen=Date.now();
if(m.type==='admin_auth'){p.adminAuthAttempts=p.adminAuthAttempts||[];const now=Date.now();p.adminAuthAttempts=p.adminAuthAttempts.filter(t=>now-t<60000);if(p.adminAuthAttempts.length>=5){send(ws,{type:'admin_auth_result',ok:false,message:'Too many attempts. Wait one minute.'});return;}p.adminAuthAttempts.push(now);p.isAdmin=safeEqual(m.password,ADMIN_PASSWORD);send(ws,{type:'admin_auth_result',ok:p.isAdmin,message:p.isAdmin?'Admin access granted.':'Incorrect password.'});}
else if(m.type==='admin_cmd')adminCommand(ws,m);
else if(m.type==='chat')chatMessage(ws,m);
else if(m.type==='join'){p.name=String(m.name||'Runner').replace(/[<>\u0000-\u001f]/g,'').slice(0,16)||'Runner';if(Array.isArray(m.look))p.look=cleanLook(m.look);if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='state'&&m.state&&typeof m.state==='object'&&(!p.lastStateAt||Date.now()-p.lastStateAt>=45)){p.lastStateAt=Date.now();const s=m.state,n=v=>Number.isFinite(Number(v))?Math.max(-10000,Math.min(10000,Number(v))):0;p.state={x:n(s.x),y:n(s.y),z:n(s.z),yaw:n(s.yaw),pitch:n(s.pitch),vx:n(s.vx),vy:n(s.vy),vz:n(s.vz),ground:s.ground!==false,slide:!!s.slide,zip:!!s.zip,climb:!!s.climb,sprint:!!s.sprint,eye:n(s.eye),dip:n(s.dip),roll:n(s.roll),dance:!!s.dance,dead:!!s.dead,mode:'parkour'};if(p.roomId){const r=roomOf(ws);if(r)for(const other of r.players)if(other!==ws)send(other,{type:'player_state',player:pub(p)});}else for(const [other,q] of clients)if(other!==ws&&!q.roomId)send(other,{type:'player_state',player:pub(p)});}
else if(m.type==='mg_quick')mgQuick(ws);
else if(m.type==='mg_input'){const r=mgRoomOf(ws);if(r&&(r.mg.phase==='play'||r.mg.phase==='lobby')&&p.mgAlive){const v=m.input||{};p.mgInput={x:Math.max(-1,Math.min(1,Number(v.x)||0)),z:Math.max(-1,Math.min(1,Number(v.z)||0)),jump:!!v.jump,push:!!v.push};}}
else if(m.type==='get_rooms')send(ws,{type:'room_list',rooms:roomList()});
else if(m.type==='create_room')createRoom(ws,m);
else if(m.type==='join_room')joinRoom(ws,m);
else if(m.type==='start_room')startRoom(ws);
else if(m.type==='leave_room')leaveRoom(ws);
else if(m.type==='parkour_death')parkourDeath(ws,m);
else if(m.type==='checkpoint')setCheckpoint(ws,m);
else if(m.type==='push_request')pushPlayer(ws,m);
else if(m.type==='died')diedMsg(ws,m);
});ws.on('close',()=>{leaveRoom(ws);clients.delete(ws);for(const [other] of clients)send(other,{type:'player_leave',id:p.id});updateRooms();});});

setInterval(()=>{for(const r of rooms.values())if(r.mode==='minigame')mgTick(r);},50);
// No enemy or combat simulation exists in the co-op server.
setInterval(()=>{for(const [id,r] of rooms){if(!r.players.length){rooms.delete(id);continue;}if(r.status==='playing'&&r.emptySince&&Date.now()-r.emptySince>60000){sendRoom(r,{type:'room_end',reason:'Room closed because every runner finished or left.'});for(const ws of r.players){const p=playerOf(ws);if(p)p.roomId=null;}rooms.delete(id);}}updateRooms();},15000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Pen Parkour v${GAME_VERSION} server listening on ${PORT}`));
