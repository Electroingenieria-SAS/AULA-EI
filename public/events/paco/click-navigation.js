// V74 point-and-click controller. It uses the existing movement, collision,
// interaction, camera and save systems; never changes the authored maps.
const PacoClick=(()=>{
 let mode='hybrid',command=null,mark=null,view=null,hover=null,miniAt=-Infinity,miniScene='',selected=null,pending=null,requestFrame=0;
 const allowed=()=>ready&&!transition&&!dlg.open&&!pauseDialog.open&&!hammerBusy()&&!assistedMove;
 const point=(event,el)=>{
  const r=el.getBoundingClientRect();
  if(!r.width||!r.height)return null;
  return {x:(event.clientX-r.left)*el.width/r.width,y:(event.clientY-r.top)*el.height/r.height};
 };
 function world(px,py){
  if(!view||!view.a||!view.d)return null;
  return {x:(px-view.e)/view.a,y:(py-view.f)/view.d};
 }
 function capture(transform){view={a:transform.a,d:transform.d,e:transform.e,f:transform.f};}
 function valid(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<W&&p.y<(map.viewHeight||H);}
 function targetAt(p){
  if(!valid(p))return null;
  // The whole rendered character, including its head, is selectable.
  const actors=sceneNPCs().filter(n=>{
   if(n.item==='tree')return Math.hypot(p.x-n.x,p.y-n.y)<24;
   const h=actorHeight(n);
   return Math.abs(p.x-n.x)<=Math.max(12,h*.34)&&p.y>=n.y-h-7&&p.y<=n.y+7;
  }).sort((a,b)=>b.y-a.y);
  if(actors.length){const n=actors[0];return {id:n.id,npc:true,x:n.x,y:n.y,kind:'objective',label:n.name};}
  if(scene==='library'){
   const prop=libraryProps.find(q=>q.kind!=='npc'&&Math.abs(p.x-propPosition(q).x)<=30&&p.y>=q.y-52&&p.y<=q.y+6);
   const z=prop&&map.interactions.find(q=>q.id===prop.zone);
   if(z)return {id:z.id,x:z.x+z.w/2,y:z.y+z.h/2,npc:false,kind:'objective',label:z.label};
  }
  // Also select the currently illuminated mission marker or physical tool.
  const d=activeGuideDestination();
  if(d&&Math.abs(p.x-d.x)<=20&&Math.abs(p.y-(d.y-(d.npc?d.height+23:d.id==='log_tools'?121:38)))<=24)return d;
  const reader=scene==='workshop'&&!log.scanner&&!log.done&&map.interactions.find(z=>z.id==='log_tools');
  if(reader&&Math.abs(p.x-(reader.x+reader.w/2))<=26&&p.y>=reader.y-90&&p.y<=reader.y-43)return {id:reader.id,x:reader.x+reader.w/2,y:reader.y+reader.h/2,npc:false,kind:'objective',label:reader.label};
  const z=map.interactions.filter(z=>{
   const door=portalSpec(z.id)?.solid;
   return door&&p.x>=door[0]&&p.x<=door[2]&&p.y>=door[1]&&p.y<=door[3]||Math.hypot(p.x-(z.x+z.w/2),p.y-(z.y+z.h/2))<=Math.min(15,z.w/2,z.h/2);
  }).sort((a,b)=>portalDistance(a,p.x,p.y)-portalDistance(b,p.x,p.y))[0];
  return z?{id:z.id,npc:false,x:z.x+z.w/2,y:z.y+z.h/2,kind:'objective',label:z.label}:null;
 }
 function groundPath(p,start={x:player.x,y:player.y}){
  if(!valid(p)||isBlocked(p.x,p.y))return null;
  if(portalClearPath(start.x,start.y,p.x,p.y))return [start,p];
  const path=PacoMissionRoute.plan(start,{...p,reach:35},(x,y)=>!isBlocked(x,y),portalClearPath,(x,y)=>Math.hypot(x-p.x,y-p.y)<=23&&portalClearPath(x,y,p.x,p.y),{width:W,height:map.viewHeight||H});
  if(path)path.push(p);
  return path;
 }
 // Exact interaction anchors are derived from the authored access zones,
 // not from the broad proximity radius. Never activate an object across a table.
 function anchors(dest){
  if(!dest)return [];
  const points=[],add=(x,y,face)=>{if(!valid({x,y})||isBlocked(x,y))return;points.push({x,y,face});};
  if(dest.npc){
   const n=sceneNPCs().find(q=>q.id===dest.id);if(!n)return [];
   if(n.item==='tree'){add(n.x,n.y,n.x<appleTrunk.x?'right':'left');return points;}
   const stop=n.item?(n.item==='cat'?14:10):P.radius+n.radius+4;
   // South/front first. Side approaches are available if the front is blocked.
   for(const [dx,dy,face] of [[0,1,'up'],[-1,0,'right'],[1,0,'left'],[0,-1,'down']]){
    for(const extra of [0,4,8]){
     const x=n.x+dx*(stop+extra),y=n.y+dy*(stop+extra);
     if(actorApproach(n,x,y))add(x,y,face);
    }
   }
   return points;
  }
  const z=map.interactions.find(q=>q.id===dest.id);if(!z)return [];
  const spec=portalSpec(z.id),cx=z.x+z.w/2,cy=z.y+z.h/2;
  if(spec){
   const front=spec.side===1?Math.max(cy,spec.solid[3]+PORTAL_CLEARANCE+4):Math.min(cy,spec.solid[1]-PORTAL_CLEARANCE-4);
   for(const dy of [0,8,16,24,32])for(const dx of [0,-8,8,-16,16,-24,24,-36,36]){
    const x=cx+dx,y=front+spec.side*dy;if(portalApproach(z,x,y))add(x,y,spec.side===1?'up':'down');
   }
   return points;
  }
  if(scene==='library'&&z.id==='library_up'){const [x,y]=libraryGroundStair.approach;if(objectApproach(z,x,y))add(x,y,'right');return points;}
  const face=z.id==='libros'?'right':'up';
  for(const fy of [.5,.7,.3,.9,.1])for(const fx of [.5,.3,.7,.1,.9]){
   const x=z.x+z.w*fx,y=z.y+z.h*fy;
   if(objectApproach(z,x,y))add(x,y,face);
  }
  return points;
 }
 function preciseRoute(dest){
  const list=anchors(dest);if(!list.length)return null;
  const start={x:player.x,y:player.y};
  // Prefer the intended front point; if inaccessible, search for a reachable
  // alternate within the authored interaction footprint.
  const preferred=list[0];
  if(portalClearPath(start.x,start.y,preferred.x,preferred.y))return {path:[start,preferred],anchor:preferred};
  let match=null;
  const path=PacoMissionRoute.plan(start,{x:preferred.x,y:preferred.y,reach:Math.max(120,...list.map(p=>Math.hypot(p.x-preferred.x,p.y-preferred.y)+25))},
    (x,y)=>!isBlocked(x,y),portalClearPath,(x,y)=>{
     match=list.find(p=>Math.hypot(x-p.x,y-p.y)<=23&&portalClearPath(x,y,p.x,p.y));return !!match;
    },{width:W,height:map.viewHeight||H});
  if(!path||!match)return null;
  return {path:[...path,match],anchor:match};
 }
 function atAnchor(dest,anchor){
  if(!anchor||Math.hypot(player.x-anchor.x,player.y-anchor.y)>2.5||isBlocked(player.x,player.y))return false;
  return anchors(dest).some(p=>Math.hypot(p.x-anchor.x,p.y-anchor.y)<=2.5)&&!!resolveTarget(dest);
 }
 function resolveTarget(dest){
  if(!dest)return null;
  if(dest.npc){const n=sceneNPCs().find(q=>q.id===dest.id);return n&&actorApproach(n)?{id:'npc_v8_'+n.id,npc:n,label:n.name}:null;}
  const z=map.interactions.find(q=>q.id===dest.id);
  return z&&objectApproach(z)?z:null;
 }
 function navStatus(text){const el=document.getElementById('clickMapStatus');if(el&&el.textContent!==text)el.textContent=text;}
 function cancel(clear=true){command=null;pending=null;if(requestFrame){cancelAnimationFrame(requestFrame);requestFrame=0;}if(clear){mark=null;selected=null;navStatus('Pulsa el suelo para caminar');}}
 function request(p,select=true){
  if(mode==='classic'||!allowed()||!valid(p))return false;
  // Cancel the former instruction, never accumulate movement requests.
  const dest=select?targetAt(p):null;
  if(dest&&selected?.dest.id===dest.id&&selected.dest.npc===dest.npc&&atAnchor(selected.dest,selected.anchor))return PacoTools.activateSelected();
  cancel();
  const route=dest?preciseRoute(dest):null,path=dest?route?.path:groundPath(p);
  if(!path){mark={...p,at:performance.now(),failed:true};message.textContent='No hay un recorrido libre hasta ese punto.';navStatus('Destino no accesible');return false;}
  if(motion.dance)stopPose();heldPhysicalKeys.clear();keys.clear();touches.clear();celebration=null;
  const end=path.at(-1);
  mark={x:end.x,y:end.y,at:performance.now(),interact:!!dest};
  command={scene,path,index:1,dest,p,retries:0,anchor:route?.anchor};navStatus(dest?'Hacia '+dest.label:'En movimiento');
  return true;
 }
 function tick(dt){
  if(!command)return false;
  if(!allowed()||command.scene!==scene){cancel();return false;}
  const q=command;
  // Check the selected target again, so a stale command can never grant
  // access or activate a different NPC/door from the one actually clicked.
  if(q.index>=q.path.length){
   const z=q.dest&&atAnchor(q.dest,q.anchor)?resolveTarget(q.dest):null;
   if(q.dest&&!z){if(q.retries<1){q.retries++;const route=preciseRoute(q.dest);if(route){q.path=route.path;q.anchor=route.anchor;q.index=1;return true;}}message.textContent='No hay un punto de interacción libre.';}
   cancel(false);navStatus(q.dest&&!z?'Acércate al objetivo':'Destino alcanzado');player.moving=false;player.phase=0;
   if(z){player.dir=q.anchor.face;selected={dest:q.dest,anchor:q.anchor};navStatus('En posición · '+q.dest.label);PacoTools.arrive(z);}
   return true;
  }
  const b=q.path[q.index],dx=b.x-player.x,dy=b.y-player.y,d=Math.hypot(dx,dy);
  if(d<.05){q.index++;return true;}
  // Swept travel at the same speed as keyboard walking. No teleportation.
  if(!portalClearPath(player.x,player.y,b.x,b.y)){
   if(q.retries++<1){const route=q.dest?preciseRoute(q.dest):null,path=q.dest?route?.path:groundPath(q.p);if(path){q.path=path;q.anchor=route?.anchor;q.index=1;return true;}}
   cancel();player.moving=false;player.phase=0;message.textContent='El camino está bloqueado. Elige otro punto.';navStatus('Camino bloqueado');return true;
  }
  const distance=Math.min(d,P.speed*(motion.bend?.44:sprinting()?1.42:1)*Math.max(0,Math.min(.05,dt))),nx=player.x+dx/d*distance,ny=player.y+dy/d*distance;
  if(!portalClearPath(player.x,player.y,nx,ny)){cancel();player.moving=false;return true;}
  player.x=nx;player.y=ny;player.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  player.moving=distance>.001;blocked=false;if(player.moving)advanceStride(distance,sprinting());
  if(distance>=d-.001)q.index++;
  return true;
 }
 function paint(c){
  if(!mark||transition||dlg.open||pauseDialog.open||mode==='classic')return;
  const elapsed=(performance.now()-mark.at)/1000;
  if(!command&&elapsed>1.4){mark=null;return;}
  if(command){
   const path=[{x:player.x,y:player.y}],remaining=command.path.slice(command.index,command.index+5);
   for(const p of remaining){const prev=path.at(-1);if(!portalClearPath(prev.x,prev.y,p.x,p.y))break;path.push(p);}
   for(const m of PacoMissionRoute.markers(path,180,20)){
    if(isBlocked(m.x,m.y))continue;
    c.save();pacoClipActor(c,depthRegions,m.y,{left:m.x-6,right:m.x+6,top:m.y-4,bottom:m.y+4},m.x);
    c.translate(m.x,m.y);c.scale(1,.6);c.rotate(m.angle);c.globalAlpha=.7;c.strokeStyle='#94e6da';c.lineWidth=1.3;c.beginPath();c.moveTo(-3,-4);c.lineTo(2,0);c.lineTo(-3,4);c.stroke();c.restore();
   }
  }
  const pulse=reducedMotion?0:Math.min(1,elapsed/.65),x=mark.x,y=mark.y;
  c.save();pacoClipActor(c,depthRegions,y,{left:x-24,right:x+24,top:y-15,bottom:y+15},x);
  c.translate(x,y);c.scale(1,.58);c.strokeStyle=mark.failed?'#ef9a91':mark.interact?'#ffe19a':'#80e1dd';c.fillStyle=c.strokeStyle;
  c.globalAlpha=.9;
  c.lineWidth=1.8;c.beginPath();c.arc(0,0,12+4*pulse,0,Math.PI*2);c.stroke();
  if(!reducedMotion&&elapsed<.7){c.globalAlpha=(1-pulse)*.65;c.beginPath();c.arc(0,0,16+13*pulse,0,Math.PI*2);c.stroke();}
  c.globalAlpha=.9;c.beginPath();c.moveTo(0,-5);c.lineTo(5,0);c.lineTo(0,5);c.lineTo(-5,0);c.closePath();c.fill();c.restore();
 }
 function mini(plate){
  const el=document.getElementById('clickMinimap'),wrap=document.getElementById('clickMapPanel');
  if(!el||!wrap)return;
  wrap.hidden=mode==='classic'||!!transition||dlg.open||pauseDialog.open;
  if(wrap.hidden||!plate||!view)return;
  const now=performance.now();if(miniScene===scene&&now-miniAt<150)return;
  miniAt=now;miniScene=scene;
  const c=el.getContext('2d'),sx=el.width/W,sy=el.height/(map.viewHeight||H);
  c.clearRect(0,0,el.width,el.height);c.drawImage(plate,0,0,plate.width,plate.height*(map.viewHeight||H)/H,0,0,el.width,el.height);
  c.fillStyle='#07182b38';c.fillRect(0,0,el.width,el.height);
  c.strokeStyle='#d5e6f4b0';c.lineWidth=1.4;
  c.strokeRect(-view.e/view.a*sx,-view.f/view.d*sy,canvas.width/view.a*sx,canvas.height/view.d*sy);
  const d=activeGuideDestination();
  if(d){c.fillStyle='#ffda70';c.beginPath();c.arc(d.x*sx,d.y*sy,3.5,0,Math.PI*2);c.fill();}
  if(command&&mark){c.strokeStyle='#82eadc';c.lineWidth=2;c.beginPath();c.arc(mark.x*sx,mark.y*sy,4,0,Math.PI*2);c.stroke();}
  c.fillStyle='#f4fbff';c.strokeStyle='#164c91';c.lineWidth=2;c.beginPath();c.arc(player.x*sx,player.y*sy,4,0,Math.PI*2);c.fill();c.stroke();
  document.getElementById('clickMapName').textContent=map.name;
 }
 function setMode(v){mode=['hybrid','click','classic'].includes(v)?v:'hybrid';cancel();document.getElementById('stage').dataset.controls=mode;document.getElementById('navigationMode').value=mode;document.getElementById('clickMapPanel').hidden=mode==='classic';}
 function init(){
  setMode(mode);PacoClickEffects.init();
  canvas.addEventListener('contextmenu',e=>{if(mode!=='classic')e.preventDefault();});
  // Coalesce rapid clicks to the most recent point per display frame.
  // Right click always walks, left click/tap selects explicit objects.
  canvas.addEventListener('pointerdown',e=>{
   if(mode==='classic'||e.isPrimary===false||![0,2].includes(e.button)||!allowed())return;
   const p=point(e,canvas),w=p&&world(p.x,p.y);if(!valid(w))return;
   e.preventDefault();canvas.focus({preventScroll:true});pending={p:w,select:e.button!==2};
   if(!requestFrame)requestFrame=requestAnimationFrame(()=>{requestFrame=0;const next=pending;pending=null;if(next)request(next.p,next.select);});
  });
  canvas.addEventListener('pointermove',e=>{
   if(mode==='classic'||!allowed()||e.pointerType==='touch'){delete canvas.dataset.cursor;canvas.style.cursor='';return;}
   const p=point(e,canvas),w=p&&world(p.x,p.y);
   hover=w&&targetAt(w);canvas.dataset.cursor=hover?'target':valid(w)&&!isBlocked(w.x,w.y)?'walk':'blocked';canvas.style.cursor='';
  });
  canvas.addEventListener('pointerleave',()=>{hover=null;delete canvas.dataset.cursor;canvas.style.cursor='';});
  const el=document.getElementById('clickMinimap');
  el.addEventListener('click',e=>{const p=point(e,el);if(p){request({x:p.x/el.width*W,y:p.y/el.height*(map.viewHeight||H)},false);canvas.focus({preventScroll:true});}});
  document.getElementById('navigationMode').onchange=e=>{releaseMovement();setMode(e.target.value);saveGame();};
  document.getElementById('clickMapZoom').onclick=()=>{zoom=zoom===1?1.65:1;document.getElementById('zoom').value=String(zoom);cameraX=cameraY=null;saveGame();canvas.focus({preventScroll:true});};
 }
 return {init,setMode,get mode(){return mode;},get active(){return !!command;},get selected(){return selected&&atAnchor(selected.dest,selected.anchor)?resolveTarget(selected.dest):null;},cancel,request,tick,capture,world,paint,mini,targetAt,groundPath,anchors,preciseRoute,atAnchor};
})();
