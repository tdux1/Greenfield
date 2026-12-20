// Greenfield v5 - small authoritative relay for a shared Minecraft-style world.
// The terrain is generated identically on every client; the server relays players, chat, block edits and the world clock.
const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const VERSION='5.6',PORT=Number(process.env.PORT)||8000,INDEX=path.join(__dirname,'index.html'),ALT_INDEX=path.join(__dirname,'index.html'),SAVE=path.join(__dirname,'world.json');
const MAX_ID=63,MIN_Y=-200,MAX_Y=128,LIMIT=8000,MAX_EDITS=200000,DAY_LEN=600,REACH=10;
let worldSeed=(Math.random()*2147483646|0)+1;
const TORCH_MIN=32,TORCH_MAX=36,WATER=10; // ids that never trap a player

const server=http.createServer((req,res)=>{
 const p=(req.url||'/').split('?')[0];
 if(p==='/'||p==='/index.html'||p==='/Greenfield.html'){const file=fs.existsSync(INDEX)?INDEX:ALT_INDEX;fs.readFile(file,(err,data)=>{if(err){res.writeHead(500,{'Content-Type':'text/plain; charset=utf-8'});return res.end('Game file missing: add index.html or Greenfield.html beside server.js');}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store, max-age=0'});res.end(data);});return;}
 res.writeHead(404);res.end('Not found');
});
const wss=new WebSocketServer({server,maxPayload:16*1024*1024});
const players=new Map(),edits=new Map();let nextId=1,npcSnapshot=null,npcAt=0;
function sendWorld(ws,p,spawn){send(ws,{type:'world',spawn,time:worldTime(),seed:worldSeed,players:inWorld().filter(([s])=>s!==ws).map(([,q])=>pub(q)),npcSnapshot});const all=[...edits.values()];for(let i=0;i<all.length;i+=600)send(ws,{type:'world_edits',items:all.slice(i,i+600)});send(ws,{type:'world_done'});}

// ---- world clock (0..1 of a day, shared by everybody) ----
let clockBase=.08,clockAt=Date.now();
const worldTime=()=>(((clockBase+(Date.now()-clockAt)/1000/DAY_LEN)%1)+1)%1;

// ---- persistence: edits survive a restart ----
try{const d=JSON.parse(fs.readFileSync(SAVE,'utf8'));if(Number.isInteger(d.seed))worldSeed=d.seed>>>0;if(Array.isArray(d.edits))for(const e of d.edits)if(e.id!==WATER)edits.set(e.x+','+e.y+','+e.z,e);if(typeof d.time==='number'){clockBase=d.time;clockAt=Date.now();}console.log('Loaded',edits.size,'block edits');}catch{}
let dirty=false;
function save(){if(!dirty)return;dirty=false;try{fs.writeFileSync(SAVE+'.tmp',JSON.stringify({seed:worldSeed,time:worldTime(),edits:[...edits.values()]}));fs.renameSync(SAVE+'.tmp',SAVE);}catch(e){console.error('save failed',e.message);}}
setInterval(save,10000);
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{dirty=true;save();process.exit(0);});

const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<24*1024*1024)ws.send(JSON.stringify(d));};
const inWorld=()=>[...players.entries()].filter(([,p])=>p.inWorld);
function broadcast(d,except){const s=JSON.stringify(d);for(const [ws,p] of players)if(p.inWorld&&ws!==except&&ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<512*1024)ws.send(s);}
const pub=p=>({id:p.id,name:p.name,state:p.state});
const num=(v,lim=1e5)=>Number.isFinite(Number(v))?Math.max(-lim,Math.min(lim,Number(v))):0;
const presence=()=>broadcast({type:'presence',count:inWorld().length});
const systemChat=message=>broadcast({type:'chat',name:'',message,at:Date.now()});
setInterval(()=>broadcast({type:'time',t:worldTime()}),30000); // keep clocks from drifting

wss.on('connection',ws=>{
 const id=String(nextId++),a=Number(id)*2.3999632297,r=3+Math.min(6,Math.sqrt(Number(id))*.45);
 const spawn={x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:a+Math.PI};
 const p={id,name:'Player'+id,state:{x:spawn.x,y:8,z:spawn.z,yaw:spawn.yaw,pitch:0,sneak:false,fly:false,held:0,using:false,mode:'survival'},inWorld:false,hp:20,lastAttack:0,tokens:40,tokAt:Date.now()};
 players.set(ws,p);ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});
 send(ws,{type:'welcome',id,version:VERSION,spawn,seed:worldSeed});
 ws.on('message',raw=>{
  if(raw.length>2*1024*1024)return;let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;
  const now=Date.now();
  if(m.type==='join'){p.name=String(m.name||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,16)||p.name;}
  else if(m.type==='host_world_start'&&!p.inWorld){
   if(inWorld().length>0){send(ws,{type:'error',message:'A world is already being hosted. Join it or wait until everyone leaves before hosting another.'});return;}
   const seed=Number(m.seed);if(!Number.isInteger(seed)||seed<1||seed>4294967295)return;p.hostUpload={seed:seed>>>0,items:[],started:now};send(ws,{type:'host_ready'});
  }
  else if(m.type==='host_world_part'&&!p.inWorld&&p.hostUpload&&Array.isArray(m.items)){
   if(now-p.hostUpload.started>120000||p.hostUpload.items.length+m.items.length>150000){p.hostUpload=null;send(ws,{type:'error',message:'World upload exceeded the limit. Try a smaller world.'});return;}
   for(const e of m.items){if(!e||!Number.isSafeInteger(e.x)||!Number.isSafeInteger(e.y)||!Number.isSafeInteger(e.z)||!Number.isInteger(e.id)||Math.abs(e.x)>LIMIT||Math.abs(e.z)>LIMIT||e.y<MIN_Y||e.y>=MAX_Y||e.id<0||e.id>MAX_ID)continue;p.hostUpload.items.push(e);}
  }
  else if(m.type==='host_world_finish'&&!p.inWorld&&p.hostUpload){
   if(inWorld().length>0){p.hostUpload=null;send(ws,{type:'error',message:'Another player is already hosting a world.'});return;}
   worldSeed=p.hostUpload.seed;edits.clear();for(const e of p.hostUpload.items)edits.set(e.x+','+e.y+','+e.z,{x:e.x,y:e.y,z:e.z,id:e.id});p.hostUpload=null;npcSnapshot=null;clockBase=.08;clockAt=now;dirty=true;p.inWorld=true;
   sendWorld(ws,p,{x:Math.cos(Number(p.id)*2.3999632297)*4,z:Math.sin(Number(p.id)*2.3999632297)*4,yaw:0});broadcast({type:'player_join',player:pub(p)},ws);systemChat(p.name+' hosted a new world');presence();
  }
  else if(m.type==='enter_world'){
   if(p.inWorld)return;p.inWorld=true;sendWorld(ws,p,{x:Math.cos(Number(p.id)*2.3999632297)*4,z:Math.sin(Number(p.id)*2.3999632297)*4,yaw:0});
   broadcast({type:'player_join',player:pub(p)},ws);systemChat(p.name+' joined the game');presence();
  }
  else if(m.type==='leave_world'&&p.inWorld){p.inWorld=false;broadcast({type:'player_leave',id:p.id});systemChat(p.name+' left the game');presence();}
  else if(m.type==='state'&&p.inWorld&&m.state&&typeof m.state==='object'){
   if(now-(p.lastState||0)<30)return;p.lastState=now;const s=m.state;
   p.state={x:num(s.x,LIMIT+64),y:num(s.y,500),z:num(s.z,LIMIT+64),yaw:num(s.yaw),pitch:num(s.pitch,4),sneak:!!s.sneak,fly:!!s.fly,
    held:Number.isInteger(s.held)&&s.held>=0&&s.held<100000?s.held:0,using:!!s.using,mode:s.mode==='creative'?'creative':'survival'};
   broadcast({type:'player_state',player:pub(p)},ws);
  }
  else if(m.type==='npc_state'&&p.inWorld){
   // One elected client simulates villagers; the server relays snapshots so names, trades and movement match for everyone.
   const authority=[...players.values()].filter(q=>q.inWorld).sort((a,b)=>Number(a.id)-Number(b.id))[0];
   if(authority!==p||now-npcAt<180||!Array.isArray(m.villagers)||m.villagers.length>40)return;
   const clean=[];
   for(const v of m.villagers){if(!v||typeof v.name!=='string'||!Number.isFinite(v.x)||!Number.isFinite(v.y)||!Number.isFinite(v.z))continue;clean.push({id:Number(v.id)||0,name:v.name.slice(0,24),job:String(v.job||'farmer').slice(0,16),offers:Array.isArray(v.offers)?v.offers.slice(0,16):[],x:num(v.x,LIMIT),y:num(v.y,500),z:num(v.z,LIMIT),yaw:num(v.yaw,7),hp:num(v.hp,20),dead:!!v.dead,home:v.home&&Number.isFinite(v.home.x)&&Number.isFinite(v.home.z)?{x:num(v.home.x,LIMIT),z:num(v.home.z,LIMIT)}:null,village:v.village&&Number.isFinite(v.village.x)&&Number.isFinite(v.village.z)?{x:num(v.village.x,LIMIT),z:num(v.village.z,LIMIT)}:null});}
   npcSnapshot={villagers:clean,villages:Array.isArray(m.villages)?m.villages.slice(0,8).filter(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.z)).map(v=>({x:num(v.x,LIMIT),z:num(v.z,LIMIT)})):[]};npcAt=now;broadcast({type:'npc_state',...npcSnapshot});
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
