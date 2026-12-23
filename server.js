// Greenfield v6 - multi-world relay. Every world has a seed (terrain is generated identically on each client from it);
// the server relays players, chat, block edits and each world's clock, and lists hosted worlds for the multiplayer menu.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer,WebSocket}=require('ws');
const VERSION='6.0.0',PORT=Number(process.env.PORT)||8000,DATA=process.env.DATA_DIR||__dirname,INDEX=path.join(__dirname,'index.html'),SAVE=path.join(DATA,'world.json'),WDIR=path.join(DATA,'worlds');
const MAX_ID=63,MIN_Y=-200,MAX_Y=128,LIMIT=8000,MAX_EDITS=200000,DAY_LEN=600,REACH=10,TORCH_MIN=32,TORCH_MAX=36,WATER=10;
try{fs.mkdirSync(WDIR,{recursive:true});}catch{}
const hashTok=t=>crypto.createHash('sha256').update(String(t||'')).digest('hex');
const clean=(v,n)=>String(v||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,n);
const jsonOut=(res,code,o)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o));};
function readJson(req,res,cb,limit=250000){let n=0;const parts=[];req.on('data',c=>{n+=c.length;if(n>limit){jsonOut(res,413,{error:'Too large'});req.destroy();return;}parts.push(c);});
 req.on('end',()=>{let j;try{j=JSON.parse(Buffer.concat(parts).toString());}catch{return jsonOut(res,400,{error:'Bad request'});}cb(j||{});});}
const ipOf=req=>String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
const rate=new Map();function limited(key,max,ms){const now=Date.now(),l=(rate.get(key)||[]).filter(t=>now-t<ms);if(l.length>=max){rate.set(key,l);return true;}l.push(now);rate.set(key,l);return false;}

// ---- worlds (rooms) ----
const rooms=new Map();
function makeRoom(m){return {id:m.id,name:m.name,seed:m.seed>>>0,mode:m.mode==='creative'?'creative':'survival',pw:m.pw||'',owner:m.owner||'',host:m.host||'',created:m.created||Date.now(),edits:new Map(),clockBase:typeof m.time==='number'?m.time:.08,clockAt:Date.now(),dirty:false,players:new Map()};}
const roomFile=r=>r.id==='main'?SAVE:path.join(WDIR,r.id+'.json');
function loadEdits(r,list){for(const e of list||[])if(e&&e.id!==WATER)r.edits.set(e.x+','+e.y+','+e.z,{x:e.x,y:e.y,z:e.z,id:e.id});}
const worldTime=r=>(((r.clockBase+(Date.now()-r.clockAt)/1000/DAY_LEN)%1)+1)%1;
function saveRoom(r){if(!r.dirty)return;r.dirty=false;try{const f=roomFile(r);fs.writeFileSync(f+'.tmp',JSON.stringify({meta:{id:r.id,name:r.name,seed:r.seed,mode:r.mode,pw:r.pw,owner:r.owner,host:r.host,created:r.created},time:worldTime(r),edits:[...r.edits.values()]}));fs.renameSync(f+'.tmp',f);}catch(e){console.error('save failed',e.message);}}
{ // the original shared world keeps its file and seed 0 (the classic terrain)
 const main=makeRoom({id:'main',name:'Greenfield',seed:0,mode:'survival',host:'Server'});
 try{const d=JSON.parse(fs.readFileSync(SAVE,'utf8'));loadEdits(main,d.edits);if(typeof d.time==='number'){main.clockBase=d.time;}console.log('Main world:',main.edits.size,'edits');}catch{}
 rooms.set('main',main);
 for(const f of fs.readdirSync(WDIR)){if(!f.endsWith('.json'))continue;try{const d=JSON.parse(fs.readFileSync(path.join(WDIR,f),'utf8')),r=makeRoom({...d.meta,time:d.time});loadEdits(r,d.edits);rooms.set(r.id,r);}catch{}}
 console.log('Worlds loaded:',rooms.size);
}
setInterval(()=>{for(const r of rooms.values())saveRoom(r);},10000);
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{for(const r of rooms.values()){r.dirty=true;saveRoom(r);}process.exit(0);});
const inWorld=r=>[...r.players.entries()].filter(([,p])=>p.inWorld);
function broadcast(r,d,except){const s=JSON.stringify(d);for(const [ws,p] of r.players)if(p.inWorld&&ws!==except&&ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<512*1024)ws.send(s);}
const systemChat=(r,message)=>broadcast(r,{type:'chat',name:'',message,at:Date.now()});

// ---- marketplace: creators publish structure codes (open text, anyone can copy them) ----
const MARKET=path.join(DATA,'market.json');let market=[];try{market=JSON.parse(fs.readFileSync(MARKET,'utf8'));}catch{}
const saveMarket=()=>{try{fs.writeFileSync(MARKET+'.tmp',JSON.stringify(market));fs.renameSync(MARKET+'.tmp',MARKET);}catch(e){console.error('market save failed',e.message);}};
function api(req,res,pathname,query){
 const ip=ipOf(req),me=hashTok(req.headers['x-token']);
 // worlds
 if(req.method==='GET'&&pathname==='/api/worlds')return jsonOut(res,200,[...rooms.values()].map(r=>({id:r.id,name:r.name,host:r.host,players:inWorld(r).length,locked:!!r.pw,mode:r.mode,created:r.created,mine:r.owner&&r.owner===me})));
 if(req.method==='POST'&&pathname==='/api/worlds')return readJson(req,res,j=>{
  if(limited('mk'+ip,6,3600000))return jsonOut(res,429,{error:'Too many worlds created, try later'});
  const name=clean(j.name,24),host=clean(j.host,16)||'Player',seed=Number(j.seed),pw=String(j.password||'');
  if(name.length<3)return jsonOut(res,400,{error:'World name too short'});
  if(!Number.isInteger(seed)||seed<0||seed>4294967295)return jsonOut(res,400,{error:'Bad seed'});
  if(pw&&!/^\d{4}$/.test(pw))return jsonOut(res,400,{error:'Password must be 4 digits'});
  if(typeof j.token!=='string'||j.token.length<16)return jsonOut(res,400,{error:'Missing token'});
  const owner=hashTok(j.token);if([...rooms.values()].filter(r=>r.owner===owner).length>=3)return jsonOut(res,400,{error:'You can host up to 3 worlds'});
  if(rooms.size>=40)return jsonOut(res,400,{error:'The server is full of worlds'});
  const e=Array.isArray(j.edits)?j.edits:[];if(e.length%4||e.length>4*150000)return jsonOut(res,400,{error:'World too large'});
  const r=makeRoom({id:crypto.randomBytes(4).toString('hex'),name,seed,mode:j.mode,pw:pw?hashTok(pw):'',owner,host,time:typeof j.time==='number'?((j.time%1)+1)%1:.08});
  for(let i=0;i<e.length;i+=4){const x=e[i],y=e[i+1],z=e[i+2],id=e[i+3];if(![x,y,z,id].every(Number.isSafeInteger)||id<0||id>MAX_ID||id===WATER||Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y)continue;r.edits.set(x+','+y+','+z,{x,y,z,id});}
  rooms.set(r.id,r);r.dirty=true;saveRoom(r);jsonOut(res,200,{ok:true,id:r.id});},8000000);
 const wm=pathname.match(/^\/api\/worlds\/([a-z0-9]+)\/export$/);
 if(req.method==='GET'&&wm){const r=rooms.get(wm[1]);if(!r||r.id==='main'||r.owner!==me)return jsonOut(res,403,{error:'Not yours'});const flat=[];for(const e of r.edits.values())flat.push(e.x,e.y,e.z,e.id);return jsonOut(res,200,{edits:flat,time:worldTime(r)});}
 if(req.method==='POST'&&pathname==='/api/worlds/delete')return readJson(req,res,j=>{
  const r=rooms.get(String(j.id));if(!r||r.id==='main'||r.owner!==hashTok(j.token))return jsonOut(res,403,{error:'Not yours'});
  for(const ws of r.players.keys())ws.close(4000,'World closed');rooms.delete(r.id);try{fs.unlinkSync(roomFile(r));}catch{}jsonOut(res,200,{ok:true});});
 // marketplace
 if(req.method==='GET'&&pathname==='/api/market')return jsonOut(res,200,market.slice(-300).reverse().map(({code,owner,...m})=>({...m,hx:crypto.createHash('sha1').update(code).digest('hex').slice(0,12),mine:owner===me})));
 const one=pathname.match(/^\/api\/market\/([a-z0-9]+)$/);
 if(req.method==='GET'&&one){const e=market.find(x=>x.id===one[1]);return e?jsonOut(res,200,{code:e.code}):jsonOut(res,404,{error:'Not found'});}
 if(req.method==='POST'&&pathname==='/api/market')return readJson(req,res,j=>{
  if(limited('up'+ip,12,600000))return jsonOut(res,429,{error:'Slow down: 12 uploads per 10 minutes'});
  const name=clean(j.name,32),author=clean(j.author,16)||'Anonymous',code=String(j.code||'');
  if(name.length<3)return jsonOut(res,400,{error:'Name too short'});
  if(!/^GFS1\.[A-Za-z0-9_-]+$/.test(code)||code.length>150000)return jsonOut(res,400,{error:'Invalid structure code'});
  if(typeof j.token!=='string'||j.token.length<16)return jsonOut(res,400,{error:'Missing token'});
  const dim=v=>Number.isInteger(v)&&v>=1&&v<=64,blocks=j.blocks;
  if(!dim(j.w)||!dim(j.h)||!dim(j.d)||!Number.isInteger(blocks)||blocks<1||blocks>30000)return jsonOut(res,400,{error:'Bad size'});
  if(market.some(x=>x.code===code))return jsonOut(res,409,{error:'This build is already published'});
  const id=crypto.randomBytes(5).toString('hex');
  market.push({id,name,author,w:j.w,h:j.h,d:j.d,blocks,at:Date.now(),owner:hashTok(j.token),code});if(market.length>500)market.shift();saveMarket();jsonOut(res,200,{ok:true,id});});
 if(req.method==='POST'&&pathname==='/api/market/delete')return readJson(req,res,j=>{
  const i=market.findIndex(x=>x.id===String(j.id)&&x.owner===hashTok(j.token));if(i<0)return jsonOut(res,404,{error:'Not yours or not found'});market.splice(i,1);saveMarket();jsonOut(res,200,{ok:true});});
 jsonOut(res,404,{error:'Not found'});
}

const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.json':'application/json','.fbx':'application/octet-stream'};
const server=http.createServer((req,res)=>{
 let pathname;try{pathname=decodeURIComponent((req.url||'/').split('?')[0]);}catch{res.writeHead(400);return res.end('Bad request');}
 if(pathname.startsWith('/api/'))return api(req,res,pathname);
 if(pathname==='/'||pathname==='/index.html')pathname='/index.html';
 const file=path.resolve(__dirname,'.'+pathname);
 if(file!==path.resolve(__dirname,'index.html')&&!file.startsWith(path.resolve(__dirname)+path.sep)){res.writeHead(403);return res.end('Forbidden');}
 if(/(^|[\\/])(world\.json|market\.json|worlds)([\\/]|$)/.test(path.relative(__dirname,file))){res.writeHead(403);return res.end('Forbidden');}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(err.code==='ENOENT'?404:500);return res.end(err.code==='ENOENT'?'Not found':'Read error');}
  res.writeHead(200,{'Content-Type':MIME[path.extname(file).toLowerCase()]||'application/octet-stream','Cache-Control':path.extname(file)==='.html'?'no-cache':'public, max-age=3600'});res.end(data);});
});
const wss=new WebSocketServer({server,maxPayload:512*1024});
let nextId=1;
const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<4*1024*1024)ws.send(JSON.stringify(d));};
const pub=p=>({id:p.id,name:p.name,state:p.state,skin:p.skin||'alex'});
const num=(v,lim=1e5)=>Number.isFinite(Number(v))?Math.max(-lim,Math.min(lim,Number(v))):0;
function checkSleep(R){ // everybody in this world asleep -> skip to morning and wake them
 const l=inWorld(R);if(!l.length||!l.every(([,q])=>q.state.sleep))return;
 R.clockBase=1000/24000;R.clockAt=Date.now();R.dirty=true;for(const [,q] of l)q.state.sleep=false;
 broadcast(R,{type:'time',t:R.clockBase});broadcast(R,{type:'wake'});systemChat(R,'Everyone slept. Good morning!');
}
setInterval(()=>{for(const R of rooms.values())broadcast(R,{type:'time',t:worldTime(R)});},30000);

wss.on('connection',(ws,req)=>{
 let q;try{q=new URL(req.url||'/','http://x').searchParams;}catch{q=new URLSearchParams();}
 const R=rooms.get(q.get('room')||'main'),pwTry=q.get('pw')||'';
 ws.on('error',()=>{});
 if(!R){send(ws,{type:'error',message:'World not found (it may have been closed)'});return ws.close();}
 if(R.pw){const key='pw'+ipOf(req)+R.id;if(limited(key,8,600000)){send(ws,{type:'error',message:'Too many wrong passwords, wait 10 minutes'});return ws.close();}
  if(hashTok(pwTry)!==R.pw){send(ws,{type:'error',message:'Wrong password'});return ws.close();}
  rate.set(key,[]);}
 const id=String(nextId++),a=Number(id)*2.3999632297,r=3+Math.min(6,Math.sqrt(Number(id))*.45);
 const spawn={x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:a+Math.PI};
 const p={id,name:'Player'+id,skin:'alex',skinData:null,state:{x:spawn.x,y:8,z:spawn.z,yaw:spawn.yaw,pitch:0,sneak:false,fly:false,held:0,using:false,mode:R.mode},inWorld:false,hp:20,lastAttack:0,tokens:40,tokAt:Date.now()};
 R.players.set(ws,p);ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});
 const players=R.players,bc=(d,e)=>broadcast(R,d,e),sys=m=>systemChat(R,m),edits=R.edits;
 send(ws,{type:'welcome',id,version:VERSION,spawn,room:{id:R.id,name:R.name,seed:R.seed,mode:R.mode,locked:!!R.pw}});
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;
  const now=Date.now();
  if(m.type==='join'){p.name=String(m.name||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,16)||p.name;}
  else if(m.type==='enter_world'){
   if(p.inWorld)return;p.inWorld=true;
   const existing=inWorld(R).filter(([s])=>s!==ws).map(([,q])=>q);
   send(ws,{type:'world',spawn,time:worldTime(R),seed:R.seed,mode:R.mode,blockEdits:[...edits.values()],players:existing.map(pub)});
   for(const q of existing)send(ws,{type:'player_skin',id:q.id,skin:q.skin||'alex',skinData:q.skinData||null});
   bc({type:'player_join',player:pub(p)},ws);sys(p.name+' joined the game');bc({type:'presence',count:inWorld(R).length});
  }
  else if(m.type==='player_skin'&&p.inWorld){
   const skin=['alex','steve','custom'].includes(String(m.skin))?String(m.skin):'alex';
   let data=null;
   if(skin==='custom'&&typeof m.skinData==='string'&&m.skinData.startsWith('data:image/png;base64,')&&m.skinData.length<=220000)data=m.skinData;
   p.skin=data?'custom':(skin==='custom'?'alex':skin);p.skinData=data;
   bc({type:'player_skin',id:p.id,skin:p.skin,skinData:p.skinData},ws);
  }
  else if(m.type==='state'&&p.inWorld&&m.state&&typeof m.state==='object'){
   if(now-(p.lastState||0)<30)return;p.lastState=now;const s=m.state,wasSleep=!!p.state.sleep;
   p.state={x:num(s.x,LIMIT+64),y:num(s.y,500),z:num(s.z,LIMIT+64),yaw:num(s.yaw),pitch:num(s.pitch,4),sneak:!!s.sneak,fly:!!s.fly,
    held:Number.isInteger(s.held)&&s.held>=0&&s.held<100000?s.held:0,off:Number.isInteger(s.off)&&s.off>=0&&s.off<100000?s.off:0,using:!!s.using,sleep:!!s.sleep,mode:s.mode==='creative'?'creative':'survival'};
   if(p.state.sleep!==wasSleep){const l=inWorld(R);if(p.state.sleep)sys(p.name+' is sleeping ('+l.filter(([,q])=>q.state.sleep).length+'/'+l.length+')');checkSleep(R);}
   bc({type:'player_state',player:pub(p)},ws);
  }
  else if(m.type==='player_attack'&&p.inWorld){
   if(now-p.lastAttack<380)return;
   const targetId=String(m.targetId||'');if(!targetId||targetId===p.id)return;
   const entry=[...players.entries()].find(([,q])=>q.id===targetId&&q.inWorld);if(!entry)return;
   const [targetWs,target]=entry,dx=target.state.x-p.state.x,dy=target.state.y-p.state.y,dz=target.state.z-p.state.z,dist=Math.hypot(dx,dy,dz);
   if(!Number.isFinite(dist)||dist>4.6||dist<.05||target.hp<=0||p.hp<=0)return;
   p.lastAttack=now;
   const hid=Number(p.state.held)||0;let damage=1.5;
   if(hid>=110&&hid<=129){const kind=(hid-110)%4,tier=({0:1,1:2,2:3,3:1,4:4})[Math.floor((hid-110)/4)]||1;damage=kind===3?4.2+tier*.65:kind===1?3.1+tier*.72:kind===0?1.8+tier*.48:1.4+tier*.32;}
   damage=Math.max(1,Math.min(9,damage));target.hp=Math.max(0,target.hp-damage);
   const kx=dx/dist*4.4,kz=dz/dist*4.4;
   send(targetWs,{type:'player_hurt',targetId:target.id,attackerId:p.id,damage,hp:target.hp,kx,kz});
   bc({type:'player_hurt',targetId:target.id,attackerId:p.id,damage,hp:target.hp,kx,kz},targetWs);
   bc({type:'player_state',player:pub(target)},targetWs);
  }
  else if(m.type==='player_respawn'&&p.inWorld){p.hp=20;send(ws,{type:'player_respawn',id:p.id});}
  else if(m.type==='chat'&&p.inWorld){
   if(now-(p.lastChat||0)<600)return;
   const message=String(m.message||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100);if(!message)return;
   p.lastChat=now;bc({type:'chat',name:p.name,message,at:now});
  }
  else if(m.type==='time_set'&&p.inWorld){
   const t=Number(m.t);if(!Number.isFinite(t))return;
   R.clockBase=((t%1)+1)%1;R.clockAt=now;R.dirty=true;bc({type:'time',t:R.clockBase});
  }
  else if(m.type==='water_add'&&p.inWorld){
   const x=Number(m.x),y=Number(m.y),z=Number(m.z),v=Number(m.v);
   if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(v)||v<1||v>32)return;
   if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y)return;
   p.tokens=Math.min(40,p.tokens+(now-p.tokAt)/1000*40);p.tokAt=now;if(p.tokens<1)return;p.tokens--;
   const s=p.state,dx=x-s.x,dy=y+.5-(s.y+1.62),dz=z-s.z;if(dx*dx+dy*dy+dz*dz>REACH*REACH+25)return;
   bc({type:'water_add',x,y,z,v},ws);
  }
  else if(m.type==='structure'&&p.inWorld){
   const b=m.blocks;if(!Array.isArray(b)||b.length%4||b.length>4*6000||p.state.mode!=='creative')return;
   p.sTok=Math.min(8,(p.sTok===undefined?8:p.sTok)+(now-(p.sAt||now))/1000*.5);p.sAt=now;if(p.sTok<1)return;p.sTok--;
   const out=[];
   for(let i=0;i<b.length;i+=4){const x=b[i],y=b[i+1],z=b[i+2],bid=b[i+3];
    if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(bid)||bid<0||bid>MAX_ID||bid===WATER)continue;
    if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y||Math.abs(x-p.state.x)>100||Math.abs(z-p.state.z)>100)continue;
    edits.set(x+','+y+','+z,{x,y,z,id:bid});out.push(x,y,z,bid);}
   if(!out.length)return;R.dirty=true;while(edits.size>MAX_EDITS)edits.delete(edits.keys().next().value);
   bc({type:'structure',blocks:out},ws);
  }
  else if(m.type==='block_edit'&&p.inWorld){
   const x=Number(m.x),y=Number(m.y),z=Number(m.z),bid=Number(m.id);
   if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(bid))return;
   if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y||bid<0||bid>MAX_ID)return;
   p.tokens=Math.min(40,p.tokens+(now-p.tokAt)/1000*40);p.tokAt=now;if(p.tokens<1)return;p.tokens--;
   const s=p.state,dx=x-s.x,dy=y+.5-(s.y+1.62),dz=z-s.z;if(dx*dx+dy*dy+dz*dz>REACH*REACH+25)return;
   const solid=bid>0&&bid!==WATER&&!(bid>=TORCH_MIN&&bid<=TORCH_MAX);
   if(solid&&Math.abs(x-s.x)<.55&&Math.abs(z-s.z)<.55&&y+1>s.y+.15&&y<s.y+1.65)return;
   if(bid===WATER){bc({type:'water_add',x,y,z,v:32},ws);return;}
   edits.set(x+','+y+','+z,{x,y,z,id:bid});R.dirty=true;
   if(edits.size>MAX_EDITS)edits.delete(edits.keys().next().value);
   bc({type:'block_edit',x,y,z,id:bid},ws);
  }
 });
 ws.on('close',()=>{players.delete(ws);if(p.inWorld){bc({type:'player_leave',id:p.id});sys(p.name+' left the game');bc({type:'presence',count:inWorld(R).length});checkSleep(R);}});
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;try{ws.ping();}catch{}}},30000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Greenfield v${VERSION} listening on http://localhost:${PORT} (data: ${DATA})`));
