// Greenfield v5 - small authoritative relay for a shared Minecraft-style world.
// The terrain is generated identically on every client; the server relays players, chat, block edits and the world clock.
const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const VERSION='5.4',PORT=Number(process.env.PORT)||8000,INDEX=path.join(__dirname,'index.html'),SAVE=path.join(__dirname,'world.json');
const MAX_ID=63,MIN_Y=-200,MAX_Y=128,LIMIT=8000,MAX_EDITS=200000,DAY_LEN=600,REACH=10;
const TORCH_MIN=32,TORCH_MAX=36,WATER=10; // ids that never trap a player

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.fbx':'application/octet-stream','.txt':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{
 let pathname=decodeURIComponent((req.url||'/').split('?')[0]);
 // Backward-compatible aliases for older cached skin paths.
 if(pathname==='/assets/player/steve.png')pathname='/assets/skins/steve.webp';
 if(pathname==='/assets/player/alex.png')pathname='/assets/skins/alex.webp';
 const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');
 const file=path.resolve(__dirname,relative);
 if(file!==__dirname&&!file.startsWith(__dirname+path.sep)){res.writeHead(403);return res.end('Forbidden');}
 fs.readFile(file,(err,data)=>{
  if(err){res.writeHead(err.code==='ENOENT'?404:500,{'Cache-Control':'no-store'});return res.end(err.code==='ENOENT'?'Not found':'Unable to read file');}
  res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':path.basename(file)==='index.html'?'no-cache':'public, max-age=86400'});
  res.end(data);
 });
});
const wss=new WebSocketServer({server,maxPayload:256*1024});
const players=new Map(),edits=new Map();let nextId=1;

// ---- world clock (0..1 of a day, shared by everybody) ----
let clockBase=.08,clockAt=Date.now();
const worldTime=()=>(((clockBase+(Date.now()-clockAt)/1000/DAY_LEN)%1)+1)%1;

// ---- persistence: edits survive a restart ----
try{const d=JSON.parse(fs.readFileSync(SAVE,'utf8'));if(Array.isArray(d.edits))for(const e of d.edits)if(e.id!==WATER)edits.set(e.x+','+e.y+','+e.z,e);if(typeof d.time==='number'){clockBase=d.time;clockAt=Date.now();}console.log('Loaded',edits.size,'block edits');}catch{}
let dirty=false;
function save(){if(!dirty)return;dirty=false;try{fs.writeFileSync(SAVE+'.tmp',JSON.stringify({time:worldTime(),edits:[...edits.values()]}));fs.renameSync(SAVE+'.tmp',SAVE);}catch(e){console.error('save failed',e.message);}}
setInterval(save,10000);
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{dirty=true;save();process.exit(0);});

const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<4*1024*1024)ws.send(JSON.stringify(d));};
const inWorld=()=>[...players.entries()].filter(([,p])=>p.inWorld);
function broadcast(d,except){const s=JSON.stringify(d);for(const [ws,p] of players)if(p.inWorld&&ws!==except&&ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<512*1024)ws.send(s);}
const pub=p=>({id:p.id,name:p.name,state:p.state,skin:p.skin||'alex',skinData:p.skinData||null});
const num=(v,lim=1e5)=>Number.isFinite(Number(v))?Math.max(-lim,Math.min(lim,Number(v))):0;
const presence=()=>broadcast({type:'presence',count:inWorld().length});
const systemChat=message=>broadcast({type:'chat',name:'',message,at:Date.now()});
setInterval(()=>broadcast({type:'time',t:worldTime()}),30000); // keep clocks from drifting

wss.on('connection',ws=>{
 const id=String(nextId++),a=Number(id)*2.3999632297,r=3+Math.min(6,Math.sqrt(Number(id))*.45);
 const spawn={x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:a+Math.PI};
 const p={id,name:'Player'+id,state:{x:spawn.x,y:8,z:spawn.z,yaw:spawn.yaw,pitch:0,sneak:false,fly:false,held:0,using:false,mode:'survival'},skin:'alex',skinData:null,inWorld:false,hp:20,lastAttack:0,tokens:40,tokAt:Date.now()};
 players.set(ws,p);ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});
 send(ws,{type:'welcome',id,version:VERSION,spawn});
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;
  const now=Date.now();
  if(m.type==='join'){p.name=String(m.name||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,16)||p.name;}
  else if(m.type==='enter_world'){
   if(p.inWorld)return;p.inWorld=true;
   send(ws,{type:'world',spawn,time:worldTime(),blockEdits:[...edits.values()],players:inWorld().filter(([s])=>s!==ws).map(([,q])=>pub(q))});
   broadcast({type:'player_join',player:pub(p)},ws);systemChat(p.name+' joined the game');presence();
  }
  else if(m.type==='player_skin'&&p.inWorld){
    const skin=String(m.skin||'alex');if(!['alex','steve','custom'].includes(skin))return;
    const data=typeof m.skinData==='string'&&m.skinData.startsWith('data:image/png;base64,')&&m.skinData.length<=180000?m.skinData:null;
    if(skin==='custom'&&!data&&!p.skinData)return;p.skin=skin;if(data)p.skinData=data;
    broadcast({type:'player_skin',id:p.id,skin:p.skin,skinData:p.skinData},ws);
   }
   else if(m.type==='state'&&p.inWorld&&m.state&&typeof m.state==='object'){
   if(now-(p.lastState||0)<30)return;p.lastState=now;const s=m.state;
   p.state={x:num(s.x,LIMIT+64),y:num(s.y,500),z:num(s.z,LIMIT+64),yaw:num(s.yaw),pitch:num(s.pitch,4),sneak:!!s.sneak,fly:!!s.fly,
    held:Number.isInteger(s.held)&&s.held>=0&&s.held<100000?s.held:0,off:Number.isInteger(s.off)&&s.off>=0&&s.off<100000?s.off:0,using:!!s.using,mode:s.mode==='creative'?'creative':'survival'};
   broadcast({type:'player_state',player:pub(p)},ws);
  }
  else if(m.type==='player_attack'&&p.inWorld){
   if(now-p.lastAttack<380)return;
   const targetId=String(m.targetId||'');if(!targetId||targetId===p.id)return;
   const entry=[...players.entries()].find(([,q])=>q.id===targetId&&q.inWorld);if(!entry)return;
   const [targetWs,target]=entry,dx=target.state.x-p.state.x,dy=target.state.y-p.state.y,dz=target.state.z-p.state.z,dist=Math.hypot(dx,dy,dz);
   if(!Number.isFinite(dist)||dist>4.6||dist<.05||target.hp<=0||p.hp<=0)return;
   p.lastAttack=now;
   const id=Number(p.state.held)||0;let damage=1.5;
   if(id>=110&&id<=129){const kind=(id-110)%4,tier=({0:1,1:2,2:3,3:1,4:4})[Math.floor((id-110)/4)]||1;damage=kind===3?4.2+tier*.65:kind===1?3.1+tier*.72:kind===0?1.8+tier*.48:1.4+tier*.32;}
   damage=Math.max(1,Math.min(9,damage));target.hp=Math.max(0,target.hp-damage);
   const kx=dx/dist*4.4,kz=dz/dist*4.4;
   send(targetWs,{type:'player_hurt',targetId:target.id,attackerId:p.id,damage,hp:target.hp,kx,kz});
   broadcast({type:'player_hurt',targetId:target.id,attackerId:p.id,damage,hp:target.hp,kx,kz},targetWs);
   broadcast({type:'player_state',player:pub(target)},targetWs);
  }
  else if(m.type==='player_respawn'&&p.inWorld){p.hp=20;send(ws,{type:'player_respawn',id:p.id});}
  else if(m.type==='chat'&&p.inWorld){
   if(now-(p.lastChat||0)<600)return;
   const message=String(m.message||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100);if(!message)return;
   p.lastChat=now;broadcast({type:'chat',name:p.name,message,at:now});
  }
  else if(m.type==='time_set'&&p.inWorld){
   const t=Number(m.t);if(!Number.isFinite(t))return;
   clockBase=((t%1)+1)%1;clockAt=now;dirty=true;broadcast({type:'time',t:clockBase}); // everyone, including the sender
  }
  else if(m.type==='water_add'&&p.inWorld){ // water is an event, not a stored block: every client simulates its own flow
   const x=Number(m.x),y=Number(m.y),z=Number(m.z),v=Number(m.v);
   if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(v)||v<1||v>32)return;
   if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y)return;
   p.tokens=Math.min(40,p.tokens+(now-p.tokAt)/1000*40);p.tokAt=now;if(p.tokens<1)return;p.tokens--;
   const s=p.state,dx=x-s.x,dy=y+.5-(s.y+1.62),dz=z-s.z;if(dx*dx+dy*dy+dz*dz>REACH*REACH+25)return;
   broadcast({type:'water_add',x,y,z,v},ws);
  }
  else if(m.type==='block_edit'&&p.inWorld){
   const x=Number(m.x),y=Number(m.y),z=Number(m.z),bid=Number(m.id);
   if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(bid))return;
   if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y||bid<0||bid>MAX_ID)return;
   // token bucket: bursts are fine (a broken block can pop several torches), sustained spam is not
   p.tokens=Math.min(40,p.tokens+(now-p.tokAt)/1000*40);p.tokAt=now;if(p.tokens<1)return;p.tokens--;
   const s=p.state,dx=x-s.x,dy=y+.5-(s.y+1.62),dz=z-s.z;if(dx*dx+dy*dy+dz*dz>REACH*REACH+25)return; // generous for lag; +25 lets chained torch pops through
   const solid=bid>0&&bid!==WATER&&!(bid>=TORCH_MIN&&bid<=TORCH_MAX);
   if(solid&&Math.abs(x-s.x)<.55&&Math.abs(z-s.z)<.55&&y+1>s.y+.15&&y<s.y+1.65)return; // never entomb a player
   if(bid===WATER){broadcast({type:'water_add',x,y,z,v:32},ws);return;} // old clients: treat a water block as one bucket
   edits.set(x+','+y+','+z,{x,y,z,id:bid});dirty=true;
   if(edits.size>MAX_EDITS)edits.delete(edits.keys().next().value);
   broadcast({type:'block_edit',x,y,z,id:bid},ws);
  }
 });
 ws.on('close',()=>{players.delete(ws);if(p.inWorld){broadcast({type:'player_leave',id:p.id});systemChat(p.name+' left the game');presence();}});
 ws.on('error',()=>{});
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;try{ws.ping();}catch{}}},30000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Greenfield v${VERSION} listening on http://localhost:${PORT}`));
