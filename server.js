// Greenfield v5 — tiny authoritative relay for a shared Minecraft-style world.
// The world itself is generated identically on every client; the server only relays players, chat and block edits.
const http=require('http'),fs=require('fs'),path=require('path');
const {WebSocketServer,WebSocket}=require('ws');
const VERSION='5.0',PORT=Number(process.env.PORT)||8000,INDEX=path.join(__dirname,'index.html');
const MAX_ID=63,MIN_Y=-8,MAX_Y=24,LIMIT=4096,MAX_EDITS=60000;

const server=http.createServer((req,res)=>{
 const p=(req.url||'/').split('?')[0];
 if(p==='/'||p==='/index.html'){fs.readFile(INDEX,(err,data)=>{if(err){res.writeHead(500);return res.end('index.html missing');}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});res.end(data);});return;}
 if(p==='/textures.js'){fs.readFile(path.join(__dirname,'textures.js'),(err,data)=>{if(err){res.writeHead(500);return res.end('textures.js missing');}res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});res.end(data);});return;}
 res.writeHead(404);res.end('Not found');
});
const wss=new WebSocketServer({server,maxPayload:8*1024});
const players=new Map(),edits=new Map();let nextId=1;

const send=(ws,d)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<256*1024)ws.send(JSON.stringify(d));};
const inWorld=()=>[...players.entries()].filter(([,p])=>p.inWorld);
function broadcast(d,except){const s=JSON.stringify(d);for(const [ws,p] of players)if(p.inWorld&&ws!==except&&ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<128*1024)ws.send(s);}
const pub=p=>({id:p.id,name:p.name,state:p.state});
const num=(v,lim=5000)=>Number.isFinite(Number(v))?Math.max(-lim,Math.min(lim,Number(v))):0;
const presence=()=>broadcast({type:'presence',count:inWorld().length});
function systemChat(message){broadcast({type:'chat',name:'',message,at:Date.now()});}

wss.on('connection',ws=>{
 const id=String(nextId++),a=Number(id)*2.3999632297,r=3+Math.min(6,Math.sqrt(Number(id))*.45);
 const spawn={x:Math.cos(a)*r,z:Math.sin(a)*r,yaw:a+Math.PI};
 const p={id,name:'Player'+id,state:{x:spawn.x,y:8,z:spawn.z,yaw:spawn.yaw,pitch:0,sneak:false,fly:false},inWorld:false,alive:true};
 players.set(ws,p);ws.isAlive=true;ws.on('pong',()=>{ws.isAlive=true;});
 send(ws,{type:'welcome',id,version:VERSION,spawn});
 ws.on('message',raw=>{
  let m;try{m=JSON.parse(raw.toString());}catch{return;}if(!m||typeof m.type!=='string')return;
  const now=Date.now();
  if(m.type==='join'){p.name=String(m.name||'').replace(/[<>\u0000-\u001f\u007f]/g,'').trim().slice(0,16)||p.name;}
  else if(m.type==='enter_world'){
   if(p.inWorld)return;p.inWorld=true;
   send(ws,{type:'world',spawn,blockEdits:[...edits.values()],players:inWorld().filter(([s])=>s!==ws).map(([,q])=>pub(q))});
   broadcast({type:'player_join',player:pub(p)},ws);systemChat(p.name+' joined the game');presence();
  }
  else if(m.type==='state'&&p.inWorld&&m.state&&typeof m.state==='object'){
   if(now-(p.lastState||0)<30)return;p.lastState=now;const s=m.state;
   p.state={x:num(s.x),y:num(s.y,500),z:num(s.z),yaw:num(s.yaw,1e5),pitch:num(s.pitch,4),sneak:!!s.sneak,fly:!!s.fly};
   broadcast({type:'player_state',player:pub(p)},ws);
  }
  else if(m.type==='chat'&&p.inWorld){
   if(now-(p.lastChat||0)<600)return;
   const message=String(m.message||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,100);if(!message)return;
   p.lastChat=now;broadcast({type:'chat',name:p.name,message,at:now});
  }
  else if(m.type==='block_edit'&&p.inWorld){
   const x=Number(m.x),y=Number(m.y),z=Number(m.z),bid=Number(m.id);
   if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isSafeInteger(z)||!Number.isInteger(bid))return;
   if(Math.abs(x)>LIMIT||Math.abs(z)>LIMIT||y<MIN_Y||y>=MAX_Y||bid<0||bid>MAX_ID)return;
   if(now-(p.lastEdit||0)<40)return;p.lastEdit=now;
   const s=p.state,dx=x-s.x,dy=y+.5-(s.y+1.62),dz=z-s.z;if(dx*dx+dy*dy+dz*dz>10*10)return; // reach (generous for lag)
   if(bid>0&&bid!==10&&Math.abs(x-s.x)<.55&&Math.abs(z-s.z)<.55&&y+1>s.y+.15&&y<s.y+1.65)return; // never entomb a player
   edits.set(x+','+y+','+z,{x,y,z,id:bid});
   if(edits.size>MAX_EDITS)edits.delete(edits.keys().next().value);
   broadcast({type:'block_edit',x,y,z,id:bid},ws);
  }
 });
 ws.on('close',()=>{players.delete(ws);if(p.inWorld){broadcast({type:'player_leave',id:p.id});systemChat(p.name+' left the game');presence();}});
 ws.on('error',()=>{});
});
setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;try{ws.ping();}catch{}}},30000);
server.listen(PORT,'0.0.0.0',()=>console.log(`Greenfield v${VERSION} listening on ${PORT}`));
