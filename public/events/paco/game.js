// Official gameplay uses the authenticated Aula parent bridge; no LMS credentials enter the game.
const gameQuery=new URLSearchParams(location.search),gameHash=new URLSearchParams(location.hash.slice(1));
const pacoQA=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&gameQuery.get('qa')==='1';
const requestedProfile=gameHash.get('profile')||'';
let officialPacoContext=null,reviewerView=false;
if(window.parent!==window&&/^[0-9a-f-]{36}$/i.test(requestedProfile))try{
 officialPacoContext=window.parent.__pacoOfficialInit?.(window,requestedProfile)||null;
 reviewerView=window.parent.__pacoReviewGrant?.(window,requestedProfile,gameHash.get('review'))===true;
}catch{}
const levelLab=reviewerView&&gameQuery.get('view')==='test';
const PACO_TEST_MODE=levelLab||pacoQA&&gameQuery.get('persist')!=='1';
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pacoProfileScope=(officialPacoContext||reviewerView||pacoQA)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedProfile)?requestedProfile.toLowerCase():null;
const pacoFinalPreview=!levelLab&&!!pacoProfileScope&&(reviewerView||pacoQA)&&gameHash.get('final')==='1';
let launchActive=(!pacoQA&&!levelLab&&!pacoFinalPreview)||(pacoQA&&gameQuery.get('launch')==='1');
const pacoStoragePrefix='aula-ei:event:paco:v10:'+(pacoProfileScope||'standalone-practice')+':'+(pacoFinalPreview?'final-preview:':'');
const officialPaco=Boolean(officialPacoContext&&!PACO_TEST_MODE&&!pacoFinalPreview);
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d'),hint=document.getElementById('hint'),status=document.getElementById('status'),info=document.getElementById('info'),message=document.getElementById('message');
const W=map.width,H=map.height,P=map.player; const player={x:map.spawn.x,y:map.spawn.y,dir:map.spawn.direction,phase:0,moving:false};
const dirs=['up','down','left','right'];const keys=new Set(),touches=new Map();let debug=false,zoom=1.65,last=0,ready=false,blocked=false,activeZone=null,maskData,background,atlases={}; let scene="campus", scenes={}, transition=null, doorOpen=0; let cameraX=null,cameraY=null,fishingCameraMix=0,renderDt=0,renderInterval=16.7,depthRegions=[]; const fade=document.getElementById("fade"),sceneTag=document.getElementById("sceneTag"),dlg=document.getElementById("missionDialog");
const keymap={arrowup:'up',w:'up',arrowdown:'down',s:'down',arrowleft:'left',a:'left',arrowright:'right',d:'right'};const heldPhysicalKeys=new Map();function releaseMovement(){PacoClick.cancel();stopPose();heldPhysicalKeys.clear();keys.clear();touches.clear()}
// Deduplicate image requests during startup; release temporary references when initialization ends.
const startupImages=new Map();let startupLoading=true;
function load(src){const key=new URL(src,document.baseURI).href;if(startupLoading&&startupImages.has(key))return startupImages.get(key);const task=new Promise((res,rej)=>{let i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('No se pudo cargar '+src.slice(0,70)));i.src=src});if(startupLoading){startupImages.set(key,task);task.catch(()=>startupImages.delete(key))}return task}
// V31: interaction proximity is independent of the solid door footprint.
// Coordinates follow the original floor plan; doors only open via a controlled scene transition.
const portalGeometry={
 campus:{taller:{solid:[244,283,407,298],side:1},oficinas:{solid:[1065,273,1200,292],side:1},biblioteca:{solid:[185,811,310,826],side:1},centro:{solid:[659,558,752,574],side:1}},
 library:{salida:{solid:[627,840,779,877],side:-1}},
 workshop:{salida:{solid:[623,876,786,923],side:-1}},
 hub:{salida:{solid:[626,879,783,992],side:-1}},
 ...Object.fromEntries(Object.entries(officeMaps).map(([id,m])=>[id,m.portals]))
};
const PORTAL_REACH=56,PORTAL_CLEARANCE=6,OBJECT_REACH=44,NPC_EXTRA_REACH=18;
let solidFootprints=[];function compileSolidFootprints(){solidFootprints=map.collisions.map(o=>({points:o.points,minX:Math.min(...o.points.map(p=>p[0])),maxX:Math.max(...o.points.map(p=>p[0])),minY:Math.min(...o.points.map(p=>p[1])),maxY:Math.max(...o.points.map(p=>p[1]))}))}
function footprintContains(x,y,o){if(x<o.minX||x>o.maxX||y<o.minY||y>o.maxY)return false;let inside=false;for(let i=0,j=o.points.length-1;i<o.points.length;j=i++){const [ax,ay]=o.points[i],[bx,by]=o.points[j];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside}return inside}
function staticFootprintBlocked(x,y){return solidFootprints.some(o=>footprintContains(x,y,o))}
function questFootprintBlocked(x,y){return sceneNPCs().some(n=>n.item&&n.item!=='tree'&&Math.hypot(x-n.x,y-n.y)<(n.item==='cat'?12:8))||(scene==='campus'&&Math.hypot(x-appleTrunk.x,y-appleTrunk.depth)<12)}
function portalSpec(id,where=scene){return portalGeometry[where]?.[id]||null}
function portalSolidAt(x,y,where=scene){
 return Object.values(portalGeometry[where]||{}).some(({solid:[l,t,r,b]})=>{const dx=Math.max(l-x,0,x-r),dy=Math.max(t-y,0,y-b);return dx*dx+dy*dy<PORTAL_CLEARANCE*PORTAL_CLEARANCE});
}
// The soles occupy a shallow ellipse. The torso and helmet may overlap foreground art.
const soleSamples=[[-10,0],[10,0],[-7,-3],[7,-3],[-7,3],[7,3],[0,-5],[0,5]];
function soleContact(x,y){
 for(const [dx,dy] of soleSamples){
  if(maskData[((y+dy)*W+x+dx)*4]>127)return true;
 }
 return false;
}
function isBlocked(x,y,ignoreNpc=null){let ix=Math.round(x),iy=Math.round(y);return ix<P.radius||iy<P.radius||ix>=W-P.radius||iy>=H-P.radius||portalSolidAt(x,y)||maskData[(iy*W+ix)*4]>127||((scene==="library2"||inLogistics(scene)||scene.startsWith("office"))&&soleContact(ix,iy))||staticFootprintBlocked(x,y)||npcBlocked(x,y,ignoreNpc)||libraryPropBlocked(x,y)||questFootprintBlocked(x,y)}
function portalDistance(z,x=player.x,y=player.y){return Math.hypot(Math.max(z.x-x,0,x-z.x-z.w),Math.max(z.y-y,0,y-z.y-z.h))}
function portalFront(spec,y){return spec.side===1?y>=spec.solid[3]+PORTAL_CLEARANCE:y<=spec.solid[1]-PORTAL_CLEARANCE}
function portalClearPath(x,y,tx,ty){
 const steps=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/4));
 for(let i=1;i<=steps;i++){let f=i/steps;if(isBlocked(x+(tx-x)*f,y+(ty-y)*f))return false}
 return true
}
function portalApproach(z,x=player.x,y=player.y){
 const spec=portalSpec(z.id);if(!spec||portalDistance(z,x,y)>PORTAL_REACH||!portalFront(spec,y)||isBlocked(x,y))return null;
 const cx=z.x+z.w/2,cy=z.y+z.h/2,front=spec.side===1?spec.solid[3]+PORTAL_CLEARANCE+4:spec.solid[1]-PORTAL_CLEARANCE-4;
 const sy=spec.side===1?Math.max(cy,front):Math.min(cy,front);
 // Approach on the accessible side, not through furniture, walls or the closed door.
 for(const offsetY of [0,12,24,36])for(const offsetX of [0,-12,12,-24,24,-36,36]){
  const tx=cx+offsetX,ty=sy+spec.side*offsetY;
  if(!isBlocked(tx,ty)&&portalFront(spec,ty)&&portalClearPath(x,y,tx,ty))return {x:tx,y:ty}
 }
 return null
}
function advanceStride(distance,running=false){
 if(running)PacoExplore.recordRun(distance);
 const length=PacoMotion.stride(running)*PacoApprovedPlayer.height(map.player.height)/326;
 player.phase=(player.phase+10*distance/length)%10;
}
function move(dx,dy,dt){
 const len=Math.hypot(dx,dy);if(!len){player.moving=false;player.phase=0;blocked=false;return}
 dx/=len;dy/=len;const speed=P.speed*PacoExplore.speed(sprinting(),motion.bend),distance=speed*Math.min(.05,Math.max(0,dt)),n=Math.max(1,Math.ceil(distance/1.75)),sx=dx*distance/n,sy=dy*distance/n,x0=player.x,y0=player.y;blocked=false;
 // Axis-by-axis swept movement prevents tunnelling and permits smooth wall sliding.
 for(let i=0;i<n;i++){if(sx&&!isBlocked(player.x+sx,player.y))player.x+=sx;else if(sx)blocked=true;if(sy&&!isBlocked(player.x,player.y+sy))player.y+=sy;else if(sy)blocked=true}
 const walked=Math.hypot(player.x-x0,player.y-y0);player.moving=walked>.01;
 if(player.moving){advanceStride(walked,sprinting())}else player.phase=0
}
function poly(points){ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath()}
// An interaction rectangle denotes accessible floor, not the object's whole silhouette.
function objectApproach(z,x=player.x,y=player.y){
 if(scene==='library'&&z.id==='library_up'){const a=libraryGroundStair.approach;return portalDistance(z,x,y)<=OBJECT_REACH&&!isBlocked(x,y)&&portalClearPath(x,y,...a)?{x:a[0],y:a[1]}:null}
 if(portalSpec(z.id))return portalApproach(z,x,y);
 if(portalDistance(z,x,y)>OBJECT_REACH||isBlocked(x,y))return null;
 const qx=Math.max(z.x,Math.min(z.x+z.w,x)),qy=Math.max(z.y,Math.min(z.y+z.h,y));
 if(!isBlocked(qx,qy)&&portalClearPath(x,y,qx,qy))return {x:qx,y:qy};
 const points=[];for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)points.push({x:z.x+z.w*i/4,y:z.y+z.h*j/4});
 points.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
 for(const p of points)if(Math.hypot(p.x-x,p.y-y)<=OBJECT_REACH+12&&!isBlocked(p.x,p.y)&&portalClearPath(x,y,p.x,p.y))return p;
 return null
}
function actorApproach(n,x=player.x,y=player.y){
 const dx=n.x-x,dy=n.y-y,d=Math.hypot(dx,dy),reach=n.talkRadius+NPC_EXTRA_REACH;
 if(d>reach||isBlocked(x,y))return null;
 if(n.shoreAnchor){const a=n.shoreAnchor;return Math.hypot(x-a.x,y-a.y)<=32&&!isBlocked(a.x,a.y)&&portalClearPath(x,y,a.x,a.y)?a:null}
 const stop=n.item?(n.item==='tree'?0:n.item==='cat'?13:9):P.radius+n.radius+1;
 if(d<=stop)return {x,y};const f=(d-stop)/d,tx=x+dx*f,ty=y+dy*f;
 return portalClearPath(x,y,tx,ty)?{x:tx,y:ty}:null
}
function zone(){
 const exploration=PacoExplore.zone();if(exploration)return exploration;
 const n=npcZone(),distance=z=>Math.hypot(player.x-(z.x+z.w/2),player.y-(z.y+z.h/2)),inside=z=>portalDistance(z)===0;
 const exact=map.interactions.filter(z=>inside(z)&&objectApproach(z)).sort((a,b)=>distance(a)-distance(b))[0];
 if(exact){if(scene==='library'&&['libros','bench'].includes(exact.id))return libraryZoneLabel(exact);if(portalSpec(exact.id))return exact;
 if(n&&(exact.id==='npc'||Math.hypot(player.x-n.npc.x,player.y-n.npc.y)<distance(exact)))return n;return scene==='library'?libraryZoneLabel(exact):exact}
 const nearest=map.interactions.filter(z=>portalDistance(z)<=(portalSpec(z.id)?PORTAL_REACH:OBJECT_REACH)).sort((a,b)=>portalDistance(a)-portalDistance(b)||distance(a)-distance(b)).find(z=>objectApproach(z));
 // Exact zones beat expanded zones; otherwise prefer the nearest reachable point, avoiding accidental dialogue.
 if(n&&(!nearest||Math.max(0,Math.hypot(player.x-n.npc.x,player.y-n.npc.y)-n.npc.radius-18)<=portalDistance(nearest)))return n;
 return nearest?(scene==='library'&&!portalSpec(nearest.id)?libraryZoneLabel(nearest):nearest):n
}

const sceneLighting=new Map();
let worldLighting=null;
const hasSceneLighting=name=>name==='hub'||name.startsWith('office')||name==='library'||name==='library2'||name==='workshop'||name==='warehouse';
function changeScene(name){PacoLiving.reset(name);PacoEnvironment.reset(name);PacoExplore.cancelFishing();fishingCameraMix=0;PacoTools.clear();PacoClick.cancel();missionRouteCache=null;resetNpcRoutines();CampusPeople.reset();libraryStationMotion=null;libraryNoteMotion=null;if(name==='hub')revealed.clear();assistedMove=null;resetWorkshopUI();hammerEffect=null;resetPianoUI();resetMiloTrail();scene=name;map={campus:campusMap,library:libraryMap,library2:libraryUpperMap,workshop:tallerMap,warehouse:warehouseMap,...officeMaps,hub:hubMap}[name];cameraX=cameraY=null;resizeWorld();depthRegions=pacoDepthRegions(name,map);
 if(hasSceneLighting(name)&&!sceneLighting.has(name))sceneLighting.set(name,PacoLighting.setup(name,map,depthRegions,scenes[name].art));
 worldLighting=sceneLighting.get(name)||null;
 compileSolidFootprints();background=scenes[name].art;maskData=scenes[name].mask;sceneTag.textContent=map.name;PacoCinema.location(name);delete document.getElementById('logHud').dataset.content;updateLogHud();blocked=false;activeZone=null;hint.style.display='none';message.textContent='';}
function setPlayer(x,y,dir){PacoEnvironment.resetStride();PacoClick.cancel();resetMiloTrail();Object.assign(player,{x,y,dir,phase:0,moving:false});}
const gates={hub:{outer:[704,600],outerDoor:[704,565],inner:[704,980],innerSpawn:[704,778],exit:[704,980],label:"Centro de Misiones EI"},office1:{"outer": [1127, 327], "outerDoor": [1127, 286], "inner": [664, 900], "innerSpawn": [664, 716], "exit": [664, 900], "label": "Oficinas EI \u00b7 Piso 1"},library:{outer:[253,855],outerDoor:[253,821],inner:[704,839],innerSpawn:[704,784],exit:[704,839],label:'Biblioteca EI'},workshop:{outer:[320,334],outerDoor:[320,295],inner:[704,880],innerSpawn:[704,784],exit:[704,880],label:'Taller logístico EI'}};
function beginTransition(dest){
 if(!ready||transition||dlg.open)return;const enter=dest!=='campus',gate=gates[enter?dest:scene];if(!gate)return;
 const id=enter?{library:'biblioteca',workshop:'taller',office1:'oficinas',hub:'centro'}[dest]:'salida',z=map.interactions.find(z=>z.id===id),anchor=z&&portalApproach(z);if(!anchor){message.textContent='Acércate a la puerta desde el pasillo libre.';return}
 releaseMovement();transition={dest,enter,g:gate,elapsed:0,switched:false,from:[player.x,player.y],approach:[anchor.x,anchor.y],arrival:enter?gate.innerSpawn:gate.outer,final:enter?gate.innerSpawn:gate.outer,portal:true};
 fade.textContent=enter?gate.label:'Campus EI';message.textContent=enter?'Abriendo puerta…':'Abriendo salida…';
}
function smooth(t){return t*t*(3-2*t)}
// Keep the collision anchor on walkable ground. Only the rendered actor travels
// through the painted doorway, including the carried package and contact shadow.
function stockDoorTick(tr,dir){
 const half=reducedMotion ? .18 : .84;
 if(!tr.switched&&tr.elapsed>=half){
  changeScene(tr.dest);
  const [x,y]=tr.arrival;
  if(isBlocked(x,y))setPlayer(map.spawn.x,map.spawn.y,dir);
  else setPlayer(x,y,dir);
  tr.switched=true;
 }
 const u=Math.min(1,tr.elapsed/(2*half));
 const near=Math.min(u,1-u)*2;
 tr.push=reducedMotion?0:smooth(near);
 const fadeStart=reducedMotion ? .05 : .62,fadeLength=reducedMotion ? .7 : .3;
 tr.shade=smooth(Math.min(1,Math.max(0,(near-fadeStart)/fadeLength)));
 player.dir=dir;
 player.moving=!reducedMotion;
 player.phase=(tr.phase+tr.elapsed*1000/P.frameMs)%10;
 if(u===1){
  transition=null;releaseMovement();player.moving=false;player.phase=0;
  message.textContent=nextLog();saveGame();canvas.focus();
 }
}
function stockDoorActor(tr){
 if(reducedMotion)return;
 const warehouse=scene==='warehouse',q=tr.push;
 const feet=warehouse?1002:174;
 const size=1+q*(warehouse ? .08 : -.43);
 if(warehouse){
  // The south shutter sits in front of the actor, unlike the north passage.
  ctx.beginPath();ctx.rect(0,0,W,854);ctx.clip();
 }
 ctx.translate(player.x+(704-player.x)*q,player.y+(feet-player.y)*q);
 ctx.scale(size,size);ctx.translate(-player.x,-player.y);
}
function stockDoorLight(q){
 if(!q)return;
 const y=scene==='warehouse'?847:248;
 ctx.save();ctx.translate(704,y);ctx.scale(1,.48);
 const light=ctx.createRadialGradient(0,0,0,0,0,208);
 light.addColorStop(0,'#ffe5a3');light.addColorStop(.5,'#ffba534d');light.addColorStop(1,'#ffa43100');
 ctx.globalCompositeOperation='screen';ctx.globalAlpha=q*.65;
 ctx.fillStyle=light;ctx.fillRect(-208,-208,416,416);ctx.restore();
}

// Only an active stair transition can enter the stair footprint. Normal movement
// still collides with its footprint and with every original obstacle.
function libraryPathPoint(points,f){
 const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
 let d=Math.max(0,Math.min(1,f))*lengths.reduce((a,b)=>a+b,0);
 for(let i=0;i<lengths.length;i++){
  if(d<=lengths[i]||i===lengths.length-1){const q=lengths[i]?Math.min(1,d/lengths[i]):1;return [points[i][0]+(points[i+1][0]-points[i][0])*q,points[i][1]+(points[i+1][1]-points[i][1])*q]}
  d-=lengths[i];
 }
 return points[points.length-1];
}
function libraryWalk(points,f,dt,controlled=false,forcedDir=null){
 const [x,y]=libraryPathPoint(points,f),dx=x-player.x,dy=y-player.y,d=Math.hypot(dx,dy);
 if(!controlled&&!portalClearPath(player.x,player.y,x,y))return false;
 player.x=x;player.y=y;player.dir=forcedDir||(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'));
 player.moving=d>.05;if(player.moving)advanceStride(d);
 return true;
}
function finishLibraryTravel(tr){
 transition=null;doorOpen=0;fade.style.opacity='0';releaseMovement();
 player.moving=false;player.phase=0;
 message.textContent=tr.enter?'Piso 2 · Explora el archivo y el rincón de lectura.':'Piso 1 · Regresa al piano o a recepción.';
 saveGame();canvas.focus();
}
// Contact centres measured on the wooden nosings of the lower flight.
const libraryTreads=[[1286,458],[1288,441],[1291,423],[1294,405],[1297,387],
 [1300,369],[1303,351],[1306,333],[1309,315],[1312,297],[1315,279],
 [1317,261],[1319,243],[1320,225],[1320,211]];
const libraryLanding=[[1168,882],[1168,862],[1168,842],[1168,822],[1168,802],[1168,776]];
// Preserve the painted wooden stairs. Project contact light onto the tread
// underfoot, narrowing toward the landing and stopping before both rails.
function libraryStepLight(c){
 if(!transition?.libraryFloor||reducedMotion)return;
 const lower=scene==='library',steps=lower?libraryTreads:libraryLanding;
 c.save();c.globalCompositeOperation='screen';
 for(let i=1;i<steps.length-1;i++){
  const [x,y]=steps[i],strength=Math.max(0,1-Math.abs(player.y-y)/27);
  if(!strength)continue;
  const w=lower?19-i*.65:72;
  c.globalAlpha=strength*.33;c.fillStyle='#ffc469';
  c.fillRect(x-w,y-4,w*2,3);
  c.globalAlpha=strength*.6;c.fillStyle='#ffe6ac';c.fillRect(x-w,y-1,w*2,1);
 }
 c.restore();
}
function libraryFlight(tr,path,f,down){
 const steps=path.length-1;
 // Short acceleration and braking zones, constant cadence in between.
 const u=Math.max(0,Math.min(1,f)),r=.1;
 const p=(u<r?u*u/(2*r):u>1-r?1-r-(1-u)**2/(2*r):u-r/2)/(1-r);
 const q=steps*(down?1-p:p),i=Math.min(steps-1,Math.floor(q)),v=q-i;
 const [x,y]=path[i],[tx,ty]=path[i+1],lift=reducedMotion?0:Math.sin(Math.PI*v)**2;
 player.x=x+(tx-x)*v;player.y=y+(ty-y)*v;
 player.dir=down?'down':'up';player.moving=!reducedMotion;
 player.phase=(down?steps-q:q)*5%10;
 tr.liftHeight=lift*2.4;
 const contact=Math.floor(p*steps);
 if(!reducedMotion&&contact!==tr.contact&&contact>0)PacoSound.foley('wood',.76);
 tr.contact=contact;
}
function libraryFloorTick(tr,dt){
 const t=tr.elapsed,st=libraryGroundStair,a=tr.approachTime,b=tr.climbTime,swap=a+b;
 if(t<a){
  if(!libraryWalk(tr.entry,t/a,dt)){transition=null;releaseMovement();message.textContent='Acércate al descanso de la escalera.'}
  return;
 }
 if(t<swap){
  if(tr.enter)libraryFlight(tr,libraryTreads,(t-a)/b,false);
  else libraryWalk(tr.upperSteps,(t-a)/b,dt,true,'down');
  const fadeTime=Math.min(b,.46);
  tr.shade=smooth(Math.max(0,1-(swap-t)/fadeTime));return;
 }
 const path=tr.enter?libraryLanding:libraryTreads;
 if(!tr.switched){
  changeScene(tr.dest);tr.switched=true;tr.contact=0;
  setPlayer(...path[tr.enter?0:path.length-1],tr.enter?'up':'down');
 }
 const travel=reducedMotion?.18:tr.enter?1.28:3.45,elapsed=t-swap;
 tr.shade=1-smooth(Math.min(1,elapsed/Math.min(.48,travel)));
 if(elapsed<travel){libraryFlight(tr,path,elapsed/travel,!tr.enter);return}
 tr.liftHeight=0;
 if(tr.enter){setPlayer(libraryUpperMap.spawn.x,libraryUpperMap.spawn.y,'up');finishLibraryTravel(tr);return}
 const exitTime=reducedMotion?.12:.85;
 if(elapsed<travel+exitTime){libraryWalk([st.base,st.outside,st.approach],(elapsed-travel)/exitTime,dt,true);return}
 setPlayer(...st.approach,'left');finishLibraryTravel(tr);
}

function transitionTick(dt){
 const tr=transition;tr.elapsed+=dt;const t=tr.elapsed,dir=tr.libraryFloor||tr.stockDoor?(tr.enter?'up':'down'):tr.vertical?'down':tr.enter?'up':'down';
 if(tr.libraryFloor)return libraryFloorTick(tr,dt);
 if(tr.officeRide)return officeRideTick(tr);
 if(tr.stockDoor)return stockDoorTick(tr,dir);
 if(t<.65){
  const climbing=tr.steps&&t>.36&&!reducedMotion;
  const q=climbing?smooth((t-.36)/.29):smooth(Math.min(1,t/(tr.steps&&!reducedMotion?.36:.65)));
  const from=climbing?tr.approach:tr.from,to=climbing?tr.steps:tr.approach;
  const nx=from[0]+(to[0]-from[0])*q,ny=from[1]+(to[1]-from[1])*q,dx=nx-player.x,dy=ny-player.y;
  if(tr.portal&&isBlocked(nx,ny)){tr.elapsed=.65;if(!tr.libraryFloor)fade.style.opacity='1';return}
  player.x=nx;player.y=ny;player.dir=Math.hypot(dx,dy)>.1?(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'):dir;
  player.moving=Math.hypot(dx,dy)>.1;if(player.moving)advanceStride(Math.hypot(dx,dy));
  doorOpen=tr.vertical?0:Math.min(1,t/.4);if(!tr.libraryFloor)fade.style.opacity=String(Math.max(0,(t-.28)/.37));return
 }
 if(!tr.switched){
  if(!tr.libraryFloor)fade.style.opacity='1';changeScene(tr.dest);
  let [x,y]=tr.arrival;if(isBlocked(x,y)){x=map.spawn.x;y=map.spawn.y}
  if(isBlocked(x,y)){const z=map.interactions.find(z=>portalSpec(z.id)&&portalFront(portalSpec(z.id),z.y+z.h/2));if(z){for(let k=0;k<=48;k+=8){const cy=z.y+z.h/2+portalSpec(z.id).side*k;if(!isBlocked(z.x+z.w/2,cy)){x=z.x+z.w/2;y=cy;break}}}}
  setPlayer(x,y,dir);tr.arrival=[x,y];tr.final=[x,y];tr.switched=true;
 }
 if(t<.85){if(!tr.libraryFloor)fade.style.opacity='1';doorOpen=tr.vertical?0:1;return}
 // The solid threshold is crossed only during the fully black scene swap.
 player.moving=false;player.phase=0;doorOpen=tr.vertical?0:Math.max(0,1-(t-.85)/.65);if(!tr.libraryFloor)fade.style.opacity=String(Math.max(0,1-(t-.85)/.42));
 if(t>=1.5){transition=null;doorOpen=0;fade.style.opacity='0';releaseMovement();message.textContent=tr.libraryFloor?(scene==='library2'?'Piso 2 · Explora el archivo y el rincón de lectura.':'Piso 1 · Regresa al piano o a recepción.'):tr.vertical?'Piso '+scene.slice(-1)+' · Explora las estaciones.':tr.enter?(scene.startsWith('office')?'Consulta recepción o explora los pisos.':scene==='workshop'?'Consulta la computadora para iniciar la orden.':scene==='hub'?'Habla con el coordinador y consulta tus premios.':'Explora el piano y la mesa de libros.'):'Has regresado a la entrada del edificio.';saveGame();canvas.focus()}
}

// NPC V8: independent sprites, fixed foot anchors, idle animation, collision and contextual conversations.
const npcList=[{"id": "guide", "scene": "campus", "target": "npc", "x": 760, "y": 652, "name": "Guía del campus", "role": "Orientación", "body": "¡Hola, PACO! En el Centro de Misiones te esperan tres retos. Entra por la puerta principal para hablar con la coordinadora.", "action": "Consultar desafío", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "librarian", "scene": "library", "target": "recepcion", "x": 400, "y": 702, "name": "Bibliotecaria", "role": "Biblioteca", "body": "El conocimiento tiene dos retos: el piano y la mesa de libros. Explora ambos; podrás volver conmigo si necesitas orientación.", "action": "Consultar recepción", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "supervisor", "scene": "workshop", "target": "log_pc", "x": 471, "y": 420, "name": "Camilo", "role": "Taller logístico", "body": "Tenemos una orden pendiente. Revisa la terminal para conocer el problema; no despaches mercancía que esté en cuarentena.", "action": "Abrir terminal logística", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "warehouse", "scene": "warehouse", "target": "log_a01", "x": 595, "y": 686, "name": "Auxiliar de inventario", "role": "Taller logístico", "body": "Te ayudo con el conteo. Consulta la referencia A-01 y luego A-02; contrasta el resultado con recepción.", "action": "Consultar estantería A-01", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "coordinator", "scene": "hub", "target": "hub_npc", "x": 880, "y": 343, "name": "Coordinadora", "role": "Centro de Misiones", "body": "¡Bienvenido, PACO! Tu recorrido se mide por tiempo. Completa los tres retos y vuelve por tus medallas y el gran trofeo.", "action": "Consultar misiones y progreso", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "receptionist", "scene": "office1", "target": "office_reception", "x": 493, "y": 452, "name": "Diana", "role": "Oficinas · Piso 1", "body": "Tenemos un expediente por revisar. Reúne las evidencias del piso 1 y continúa con gestión y procesos.", "action": "Consultar expediente", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "analyst", "scene": "office2", "target": "office_quality", "x": 427, "y": 312, "name": "Analista de calidad", "role": "Oficinas · Piso 2", "body": "Contrasta las evidencias con el proceso antes de formular una acción. Busca la causa y verifica el control propuesto.", "action": "Consultar gestión de calidad", "radius": 10, "talkRadius": 52, "height": 64}, {"id": "executive", "scene": "office3", "target": "office_strategy", "x": 439, "y": 311, "name": "Directora", "role": "Oficinas · Piso 3", "body": "Las decisiones requieren evidencias, acciones, responsables e indicadores. Cuando tengas el plan validado, preséntalo a dirección.", "action": "Presentar expediente a gerencia", "radius": 10, "talkRadius": 52, "height": 64}]; const npcAssets={"coordinator": "assets/asset-16.png", "librarian": "assets/asset-17.png", "supervisor": "assets/asset-18.png", "warehouse": "assets/asset-19.png", "receptionist": "assets/asset-20.png", "analyst": "assets/asset-21.png", "executive": "assets/asset-22.png", "guide": "assets/asset-23.png"}; const npcImages={};
const storyNames={supervisor:['Camilo','Logística'],receptionist:['Diana','Ventas']};
for(const n of npcList)if(storyNames[n.id])[n.name,n.role]=storyNames[n.id];
const olga={id:'olga',scene:'office2',target:'office_procurement',x:0,y:0,name:'Olga',role:'Compras',radius:10,talkRadius:52,height:64};npcList.push(olga);npcAssets.olga=npcAssets.executive;
const singer={id:'caroler',scene:'library',target:'piano',x:0,y:0,name:'Cantante navideño',role:'Coro EI',radius:10,talkRadius:54,height:64};npcList.push(singer);npcAssets.caroler='assets/singer-v19.png';
const questItems=[
 {id:'quest_cat',scene:'library2',target:'library_nook',x:368,y:876,name:'Milo · gato perdido',radius:0,talkRadius:44,height:30,item:'cat'},
 {id:'quest_tree',scene:'campus',target:'appleTree',x:0,y:0,name:'Manzano',radius:0,talkRadius:46,height:20,item:'tree'},
 {id:'quest_apple',scene:'campus',target:'appleTree',x:0,y:0,name:'Manzana roja',radius:0,talkRadius:38,height:20,item:'apple'}
];npcList.push(...questItems);npcAssets.quest_cat='assets/quest-cat.svg';npcAssets.quest_apple='assets/quest-apple.svg';npcAssets.quest_hammer='assets/quest-hammer.svg';npcAssets.quest_tree=npcAssets.quest_apple;
const extraPeople=[
 ['archive','office1','office_archive','Auxiliar documental','Archivo','La solicitud se recibió el lunes y la respuesta salió el jueves. Conserva las evidencias.','receptionist'],
 ['audit','office2','office_audit','Auditor','Auditoría','No se generó ninguna alerta previa al vencimiento. Comprueba el registro.','warehouse'],
 ['process','office2','office_process','Profesional de procesos','Procesos','Necesitamos un responsable suplente y un control automático del plazo.','analyst'],
 ['team1','workshop','log_recepcion','Equipo de suministros','Logística','¡Terminamos el pedido! Gracias por tu ayuda, PACO.','warehouse','workshop'],
 ['team2','workshop','log_tools','Compañero de taller','Suministros','¡El trabajo en equipo dio resultado!','supervisor','workshop'],
 ['team3','campus','npc','Compañera de EI','Equipo EI','¡El pedido está listo! Qué alegría trabajar juntos.','receptionist','workshop'],
 ['team4','office3','office_board','Equipo de mejora','Oficinas','¡Ahora tenemos más tiempo para mejorar!','analyst','office']
];
for(const [id,sc,target,name,role,body,asset,celebration] of extraPeople){npcAssets[id]=npcAssets[asset];npcList.push({id,scene:sc,target,name,role,body,celebration,x:0,y:0,radius:10,talkRadius:52,height:64,action:'Consultar evidencia'})}
// Persistent residents occupy separate landmarks, not the mission plaza.
const treeResident=npcList.find(n=>n.id==='team3');
Object.assign(treeResident,{activity:'trees',name:'Valentina',role:'Jardines del campus',target:null,celebration:null});
npcList.push(
 {id:'resident-coach',scene:'campus',activity:'coach',x:0,y:0,name:'Instructor de carrera',role:'Entrenamiento',radius:10,talkRadius:52,height:64},
 {id:'resident-pond',scene:'campus',activity:'pond',x:0,y:0,name:'Don Emilio',role:'Cuidador del estanque',radius:10,talkRadius:52,height:64,shoreAnchor:{x:988,y:690,face:'right'}}
);
const residentStands={
 'team3':[[1040,550],[1034,564],[1028,506],[1048,475],[1080,402]],
 'resident-coach':[[406,402],[390,400],[379,382],[378,392],[445,415],[360,387]],
 'resident-pond':[[1040,724],[1035,716],[1048,718]]
};
function placeCampusResidents(){
 const m=scenes.campus.mask,mp=campusMap,placed=npcList.filter(n=>n.scene==='campus'&&!n.activity&&!n.unplaced);
 for(const n of npcList.filter(n=>n.activity)){
  const valid=([x,y])=>{
   if(placed.some(o=>Math.hypot(x-o.x,y-o.y)<140)||Math.hypot(x-mp.spawn.x,y-mp.spawn.y)<85)return false;
   if(mp.interactions.some(z=>x>=z.x-38&&x<=z.x+z.w+38&&y>=z.y-38&&y<=z.y+z.h+38))return false;
   // The caretaker stands on dry decorative ground outside PACO's permitted bank.
   // A separately authored dry path anchor keeps the narrow shore walkable.
   const a=n.shoreAnchor||{x,y};if(n.shoreAnchor){
    if(Math.hypot(x-a.x,y-a.y)>n.talkRadius+NPC_EXTRA_REACH)return false;
    if(mp.collisions.some(o=>footprintContains(x,y,{...o,minX:Math.min(...o.points.map(p=>p[0])),maxX:Math.max(...o.points.map(p=>p[0])),minY:Math.min(...o.points.map(p=>p[1])),maxY:Math.max(...o.points.map(p=>p[1]))})))return false;
   }
   for(let dy=-10;dy<=10;dy+=5)for(let dx=-14;dx<=14;dx+=7)if(m[((a.y+dy)*W+a.x+dx)*4]>127)return false;
   return true;
  };
  const candidates=residentStands[n.id],spot=candidates.find(valid);
  if(!spot){n.unplaced=true;continue}
  Object.assign(n,{x:spot[0],y:spot[1],unplaced:false});placed.push(n);
 }
}
function placeStoryActors(){const maps={campus:campusMap,library:libraryMap,library2:libraryUpperMap,workshop:tallerMap,warehouse:warehouseMap,...officeMaps,hub:hubMap};
 for(const [id,mp] of Object.entries(maps))reserveForeground(id,pacoDepthRegions(id,mp),scenes[id].mask,W,H);
 for(const n of npcList.filter(n=>n.x===0&&n.y===0&&!n.activity&&n.id!=='quest_apple'&&n.id!=='quest_tree')){const mp=maps[n.scene],z=n.target==='appleTree'?{x:224,y:466,w:0,h:0}:mp.interactions.find(x=>x.id===n.target),m=scenes[n.scene].mask;if(!z)continue;const cx=z.x+z.w/2,cy=z.y+z.h/2;let found=false;for(const spacing of [115,90,68])for(let d=38;d<190&&!found;d+=8)for(let k=0;k<16&&!found;k++){const x=Math.round(cx+d*Math.cos(k*Math.PI/8)),y=Math.round(cy+d*Math.sin(k*Math.PI/8));if(x<24||y<24||x>W-24||y>H-24||npcList.some(o=>o!==n&&o.scene===n.scene&&Math.hypot(x-o.x,y-o.y)<spacing)||mp.interactions.some(o=>x>=o.x-12&&x<=o.x+o.w+12&&y>=o.y-12&&y<=o.y+o.h+12))continue;let free=true;for(let dy=-20;dy<=20;dy+=5)for(let dx=-20;dx<=20;dx+=5)if(m[((y+dy)*W+x+dx)*4]>127)free=false;if(free){Object.assign(n,{x,y});found=true}}if(!found)n.unplaced=true}const tree=questItems.find(n=>n.id==='quest_tree'),apple=questItems.find(n=>n.id==='quest_apple');placeAppleTree(tree,apple);placeCampusResidents()}
const filmArt={campus:'assets/campus-ei.webp',office:'assets/office-1.webp',office1:'assets/office-1.webp',office2:'assets/office-2.webp',office3:'assets/office-3.webp',library:'assets/library-ground-hd.webp',library2:'assets/library-gallery.webp',workshop:'assets/workshop-ei.webp',warehouse:'assets/'+warehouseMap.background,hub:'assets/mission-hall.webp'};
function film(title,frames,end=()=>dlg.close(),master=null){
 if(master&&frames.length)return PacoCinema.movie(title,frames,master,end,()=>film(title,frames,end));
 let i=0,finished=false,paused=reducedMotion;
 const complete=()=>{if(finished)return;finished=true;end()};
 function show(){
  if(finished)return;
  const f=frames[i],last=i===frames.length-1,index=i;
  const forward=()=>{if(finished||index!==i)return;if(last)complete();else{i++;show()}};
  const back=()=>{if(!finished&&index===i&&i>0){i--;show()}};
  logDialog(title,f[1],[[last?'Continuar aventura':'Siguiente escena',forward],['Omitir cinemática',complete]]);
  const controls=document.getElementById('logOptions');
  const previous=document.createElement('button');previous.type='button';previous.textContent='Escena anterior';previous.disabled=i===0;previous.onclick=back;
  const pause=document.createElement('button');pause.type='button';pause.textContent=paused?'Reproducir':'Pausar';pause.setAttribute('aria-pressed',String(paused));pause.onclick=()=>{if(finished||index!==i)return;paused=!paused;pause.textContent=paused?'Reproducir':'Pausar';pause.setAttribute('aria-pressed',String(paused));PacoCinema.setPaused(paused)};
  controls.append(previous,pause);
  PacoCinema.frame(f[0],filmArt[f[0]],i,frames.length,{...f[2],text:f[1],paused,onAdvance:last?null:forward});
 }
 if(frames.length)show();else complete();
}
// Three narrative films, not one clip per mission. The normal mission rewards remain.
function mainFeature(title,body,name,end=()=>dlg.close(),options={}){
 const shots=[['campus',body,{shot:'wide',label:title}]];
 PacoCinema.movie(title,shots,name,end,()=>{logDialog(title,body,[['Continuar',end]])},{feature:true,autoFinish:true,...options});
}
function resumeAfterFilm(){
 if(dlg.open)dlg.close();releaseMovement();last=0;
 try{render()}finally{canvas.focus({preventScroll:true})}
}
function introStory(){
 run.introSeen=true;saveGame();
 mainFeature('PACO · El nacimiento del Campus EI','Tu aventura comienza aquí.','opening-anime',resumeAfterFilm,{dissolve:true});
}
function finishStory(id){
 // Only a concise mission-completion dialogue; no additional cinematic.
 logDialog('¡Misión cumplida!',missionNames[id]+' completada. Tu medalla está disponible en el Centro de Misiones.');
}
function finaleShots(lastLine){return [['hub',lastLine,{shot:'wide',label:'Las tres medallas',award:'grand'}]]}
function showFinalCongratulations(){
 const name=run.name||'PACO';
 logDialog('¡Felicitaciones, '+name+'!','Has reunido las tres medallas y conquistado el Campus EI. Tiempo total: '+timeText(campaignTime())+'.',[
  ['Seguir explorando',()=>{dlg.close();canvas.focus({preventScroll:true})}],
  ['Terminar aventura',()=>{saveGame();dlg.close();if(pacoFinalPreview){leaveFinalPreview();return}openTitleMenu()}]
 ]);
 dlg.classList.add('paco-ending');
 const awards=document.createElement('div');awards.className='paco-ending-awards';
 for(const [id,label] of [['library','Biblioteca'],['workshop','Taller'],['office','Oficinas'],['grand','Trofeo EI']]){const item=document.createElement('div'),img=document.createElement('img'),caption=document.createElement('span');img.src='assets/award-'+id+'.webp';img.alt=label;caption.textContent=label;item.append(img,caption);awards.append(item)}
 document.getElementById('missionBody').before(awards);
}
function finalFeature(lastLine){
 mainFeature('¡Felicitaciones, '+run.name+'!',lastLine,'finale-anime',showFinalCongratulations,{dissolve:false,buttonLabel:'Ver reconocimiento',endTitle:'¡Felicitaciones, '+run.name+'!',endSubtitle:'Aventura completada'});
}
let lastCinematicSeason=null;
function effectiveSeason(){return campusSeason.value==='auto'?(christmasLit()?'winter':'normal'):campusSeason.value}
function seasonFilmAllowed(){return !pacoFinalPreview&&(levelLab||!(PACO_TEST_MODE||pacoQA)||(PACO_TEST_MODE&&new URLSearchParams(location.search).get('cinemaAudit')==='1'))}
function playWinterFilm(done){
 mainFeature('El invierno llega al Campus EI','El mismo campus bajo la nieve.','season-winter',done,{dissolve:true});
}
function showFirstCarolSuccess(){
 logDialog('¡Noche de paz completada!','Las luces del campus se encendieron. Nueva misión: reúne al coro. Habla con el guía del campus y la bibliotecaria. Los dos tienen un encargo para ti; cuando los completes, el cantante aparecerá junto al piano.',[['Iniciar búsqueda',()=>dlg.close()],['Ver partituras',libraryNotebook]]);
}
function firstCarolCompleted(){
 // The music is the story trigger, not the campus doorway. Mark the new
 // season before displaying the film; save it so reloading or exiting
 // the library cannot repeat the transition. Preserve manual QA overrides.
 const season=effectiveSeason();lastCinematicSeason=season;saveGame();
 // Prepare the actual snowy exterior at the end of the film. A cut to
 // winter here prevents the outdoor weather renderer from crossfading
 // the old green campus when the library door opens.
 const afterWinter=()=>{
  try{if(season==='winter')CampusWeather.frame(scenes.campus,true,0,campusSky.value,campusSeason.value,pacoDepthRegions('campus',campusMap),true)}catch(e){console.warn('Winter artwork prewarm unavailable',e)}
  showFirstCarolSuccess();
 };
 if(season==='winter'&&seasonFilmAllowed())playWinterFilm(afterWinter);
 else afterWinter();
}
function maybeSeasonFilm(){
 if(!ready||launchActive||scene!=='campus'||debug||transition||dlg.open||pauseDialog.open||!seasonFilmAllowed())return;
 const next=effectiveSeason();if(lastCinematicSeason===null){lastCinematicSeason=next;return;}
 if(next===lastCinematicSeason)return;
 lastCinematicSeason=next;
 // This polling path serves explicit seasonal previews only. The
 // automatic musical quest plays the movie in the library itself.
 if(campusSeason.value==='winter'&&next==='winter')playWinterFilm(resumeAfterFilm);
}
function talkStory(n){return withNpcConversation(n,()=>talkStoryCore(n))}
function talkStoryCore(n){if(n.id==='guide')return run.introSeen?hubNpc():introStory();if(n.id==='olga')return buyingStory();if(n.id==='receptionist')return dianaOrder();if(n.id==='supervisor')return camiloOrder()}
function dianaOrder(){
 const readyForSale=log.found.has('camilo')&&log.scanner,registered=log.found.has('diana'),options=[];
 if(!log.done&&!registered){
  if(readyForSale)options.push(['Registrar información de venta',()=>{
   if(!log.found.has('camilo')||!log.scanner||log.found.has('diana'))return;
   log.started=true;startMission('workshop');log.found.add('diana');saveGame();updateJournal();
   logFeedback('Venta registrada','Diana confirmó seis conectores CI-24 para la orden L-024. Sube al piso 2 y habla con Olga en Compras.');
  }]);
  else options.push(['Buscar a Camilo y el lector',()=>{
   log.started=true;startMission('workshop');saveGame();updateJournal();
   logFeedback('Primero, el taller',log.found.has('camilo')?readerDirections:'Sal al campus, entra al Taller y habla con Camilo junto a la terminal de la izquierda. Registra la orden L-024 y recoge el lector.');
  }]);
 }
 options.push(['Consultar documentación de procesos',()=>docSelect()]);
 logDialog('Diana · Ventas',log.done?'¡El cliente recibió su pedido!':registered?'Ya confirmamos la venta de seis CI-24. '+nextLog():readyForSale?'PACO, confirma la venta de seis conectores industriales CI-24 para la orden L-024. Después consulta a Olga.':'PACO, tenemos una orden pendiente. Para registrar la venta, primero necesitas la asignación de Camilo y el lector de inventario del taller.',options);
}
function camiloOrder(){
 const assigned=log.found.has('camilo'),options=[];
 if(!assigned&&!log.done)options.push(['Registrar novedad logística',()=>{
  log.started=true;startMission('workshop');log.found.add('camilo');saveGame();
  logFeedback('Orden L-024 registrada',readerDirections);
 }]);
 options.push(['Abrir terminal',()=>workshopInteract({id:'log_pc'})]);
 logDialog('Camilo · Logística',log.done?'¡Terminamos! El pedido salió completo.':!assigned?
  'PACO, nos pidieron seis conectores CI-24 y solo tenemos cuatro. Registra la orden L-024 conmigo. Necesitarás el lector para buscar los otros dos.':
  !log.scanner?readerDirections:'Ya tienes la orden y el lector. Veamos qué falta para despachar el pedido.',options);
}
const readerDirections='Mira a la derecha del portón de Bodega. En la mesa bajo las herramientas hay un lector azul. Acércate, pulsa E y elige «Recoger lector».';
// Shared pixel sprite for the bench, equipment card and journal.
function readerSprite(){
 if(readerSprite.icon)return readerSprite.icon;
 const icon=document.createElement('canvas');icon.width=24;icon.height=24;
 const c=icon.getContext('2d');
 const rect=(color,...box)=>{c.fillStyle=color;c.fillRect(...box)};
 c.translate(12,12);c.rotate(.26);c.translate(-12,-12);
 rect('#061936',8,9,8,14);rect('#2369bf',9,11,6,11);rect('#072953',12,11,3,10);
 for(let y=15;y<21;y+=2)rect('#6bc3f4',9,y,3,1);
 rect('#061936',3,2,18,11);rect('#061936',5,1,14,13);
 rect('#2369bf',4,3,16,8);rect('#79dfff',5,2,14,2);rect('#061936',6,4,12,6);
 rect('#41faff',7,5,10,3);rect('#efffff',8,5,6,1);rect('#ffcf21',6,11,12,2);
 rect('#ffcf21',15,14,2,3);rect('#fff4ae',6,11,5,1);
 return readerSprite.icon=icon;
}
function drawReader(){
 if(scene!=='workshop'||log.scanner||log.done)return;
 const z=map.interactions.find(q=>q.id==='log_tools');if(!z)return;const x=z.x+z.w/2,y=z.y-47;
 ctx.save();ctx.imageSmoothingEnabled=false;
 renderContactShadow(x,y,20,5);ctx.drawImage(readerSprite(),x-21,y-40,42,42);ctx.restore();
}
function readerBench(){
 if(log.scanner||log.done)return logFeedback('Herramientas','El lector ya está en tu mochila. '+nextLog());
 if(!log.found.has('camilo'))return logFeedback('Lector de inventario','Primero habla con Camilo junto a la terminal de la izquierda. Elige «Registrar novedad logística» para que te asigne la orden.');
 const p=wsPanel('Herramientas · Lector de inventario','La pantalla indica L-024. Retira el lector de la base para escanear las etiquetas de este pedido.');
 const icon=readerSprite().cloneNode();icon.getContext('2d').drawImage(readerSprite(),0,0);
 icon.className='reader-icon';
 p.append(icon,wsButton('Recoger lector',()=>{
  if(scene!=='workshop'||!log.found.has('camilo')||log.scanner)return;
  log.scanner=true;saveGame();updateJournal();
  logFeedback('Lector en la mochila','El lector está vinculado a la orden L-024. Ya puedes consultar las etiquetas del pedido.');beginItemReveal(readerSprite());
 },'ws-primary'));
}
function buyingStory(){return withNpcConversation(npcList.find(n=>n.id==='olga'),buyingStoryCore)}
function buyingStoryCore(){if(!log.scanner||!log.found.has('diana')||!log.found.has('camilo'))return logDialog('Olga · Compras','Aún no puedo abrir la reserva. '+nextLog());return logDialog('Olga · Compras',log.found.has('olga')?'La reserva ya está autorizada, PACO. Revisemos tu siguiente objetivo.':'¡Ya encontré el problema! Dos conectores CI-24 liberados quedaron en B-02 por un error de etiquetado. Las unidades de recepción están en cuarentena y no se deben despachar.',[['Autorizar búsqueda',()=>{log.found.add('olga');logFeedback('Reserva desbloqueada','Olga autorizó la revisión de B-02. Primero registra todas las ubicaciones pendientes del taller; escanea cada etiqueta antes de conciliar.')} ]])}
function sceneNPCs(){return npcList.filter(n=>n.scene===scene&&!n.unplaced&&(!n.celebration||run.missions[n.celebration].end!==null)&&(n.id!=='caroler'||carolerUnlocked())&&(!n.item||questVisible(n)))}
function npcZone(){let n=sceneNPCs().filter(n=>actorApproach(n)).sort((a,b)=>Math.hypot(player.x-a.x,player.y-a.y)-Math.hypot(player.x-b.x,player.y-b.y))[0];return n?{id:'npc_v8_'+n.id,label:n.item?({cat:'Llamar a Milo',tree:canStrikeTree()&&appleStage()===1?'Golpear manzano':'Examinar manzano',apple:'Recoger manzana'}[n.item]):'Hablar con '+n.name,npc:n}:null}
function npcBlocked(x,y,ignore=null){return sceneNPCs().some(n=>n.id!==ignore&&!n.item&&Math.hypot(x-n.x,y-n.y)<P.radius+n.radius)}
// Local routines only for celebration staff. Mission guides and inventory,
// reception, library and office contacts retain their authored coordinates.
const npcRoutines=new Map();
function resetNpcRoutines(){
 for(const r of npcRoutines.values())if(r){r.n.x=r.homeX;r.n.y=r.homeY;}
 npcRoutines.clear();
}
function npcRoutinePointFree(n,x,y){
 if(isBlocked(x,y,n.id)||soleContact(Math.round(x),Math.round(y))||sceneNPCs().some(a=>a!==n&&!a.item&&Math.hypot(a.x-x,a.y-y)<95))return false;
 // Never stand in a mission trigger, doorway or the arrival zone.
 if(Math.hypot(x-map.spawn.x,y-map.spawn.y)<35)return false;
 return !map.interactions.some(z=>portalDistance(z,x,y)<24);
}
function chooseNpcRoute(homeX,homeY,clear){
 // Sweep the entire horizontal corridor; a front-facing step is the only
 // supported locomotion until a reviewed directional atlas is available.
 for(const length of [80,64,48,40,32,24])for(const dir of [1,-1]){
  let safe=true;
  for(let dx=0;dx<=length;dx+=2)if(!clear(homeX+dir*dx,homeY)){safe=false;break}
  if(safe)return homeX+dir*length;
 }
 return null;
}
function updateNpcRoutines(dt,enabled=!reducedMotion&&!transition&&!dlg.open&&!pauseDialog.open&&!assistedMove&&!hammerBusy()){
 for(const r of npcRoutines.values())if(r)r.moving=false;
 if(!enabled||!Number.isFinite(dt)||dt<=0)return;
 const step=Math.min(dt,.05);
 for(const n of sceneNPCs()){
  if(n.activity||!CampusPeople.canStep(n.id))continue;
  if(!npcRoutines.has(n.id)){
   const end=chooseNpcRoute(n.x,n.y,(x,y)=>npcRoutinePointFree(n,x,y));
   npcRoutines.set(n.id,end===null?null:{n,homeX:n.x,homeY:n.y,end,target:end,wait:1.8+(Number(n.id.slice(-1))||1)*.6,distance:0,direction:Math.sign(end-n.x),moving:false});
  }
  const r=npcRoutines.get(n.id);
  if(!r)continue;
  // Nearby PACO always takes priority. The actor stays where it is, never
  // snaps home, never interferes with an open conversation or assisted walk.
  if(Math.hypot(player.x-n.x,player.y-n.y)<135)continue;
  if(r.wait>0){r.wait=Math.max(0,r.wait-step);continue;}
  const dx=r.target-n.x,dir=Math.sign(dx),amount=Math.min(Math.abs(dx),16*step);
  if(amount<.015){r.target=r.target===r.end?r.homeX:r.end;r.wait=2.5+(Number(n.id.slice(-1))||1)*.45;r.distance=0;continue;}
  const nx=n.x+dir*amount;
  if(!npcRoutinePointFree(n,nx,n.y)||Math.hypot(player.x-nx,player.y-n.y)<135){r.wait=.55;continue;}
  n.x=nx;r.direction=dir;r.distance+=amount;r.moving=true;
 }
}
function actorHeight(n){return n.item?n.height:Math.round(PacoApprovedPlayer.height(map.player.height)*.90)}
function drawNPC(n){
 if(!PacoLighting.actorVisible(ctx,n.x,n.y,180))return;
 if(n.item==='cat')return drawMilo(n);
 if(n.item==='tree')return;
 const h=actorHeight(n),t=performance.now();
 ctx.save();
 pacoClipActor(ctx,depthRegions,n.y,{left:n.x-h*.48,right:n.x+h*.48,top:n.y-h-4,bottom:n.y+8});
 if(n.item){
  const im=npcImages[n.id],w=Math.round(im.width*h/im.height);
  const bob=reducedMotion?0:Math.round(Math.sin(t/480+n.x)*1.2);
  ctx.imageSmoothingEnabled=false;const paint=c=>c.drawImage(im,Math.round(n.x-w/2),Math.round(n.y-h+2-bob),w,h);
  renderContactShadow(n.x,n.y,14,5,paint);paint(ctx);
 }else{
  const distance=Math.hypot(player.x-n.x,player.y-n.y);
  const enabled=!reducedMotion&&!transition&&!pauseDialog.open&&(!n.activity||campusMotion.value!=='off')&&(!dlg.open||npcConversation?.n.id===n.id);
  const speaking=dlg.open&&npcConversation?.n.id===n.id&&npcConversation.typing;
  const visual=CampusPeople.activity(n.id,distance,t,enabled,{active:speaking,elapsed:speaking?t-npcConversation.started:0});
  const step=npcRoutines.get(n.id);if(enabled&&step?.moving){visual.step=step;visual.frame=0;visual.breath=0;visual.lean=0;}
  const activity=PacoLiving.roleVisual(n,visual,{enabled,speaking,moving:!!step?.moving,distance,player,dancing:motion.dance,sky:campusFrame?.sky});
  const paint=c=>{if(!PacoLiving.drawActivity(c,n,h,activity))CampusPeople.draw(c,n,activity.frame,h,activity)};
  renderContactShadow(n.x,n.y,14,5,paint);if(debug||transition)paint(ctx);else PacoLighting.paintActor(ctx,worldLighting,campusFrame,n.x,n.y,graphicsQuality,paint);
 }
 if(n.id==='caroler'){const phase=reducedMotion?.5:(performance.now()%1800)/1800;ctx.globalAlpha=1-phase*.65;ctx.fillStyle='#ffe69a';ctx.font='bold 14px monospace';ctx.fillText('♪',n.x+17,n.y-h-phase*20);ctx.globalAlpha=1}ctx.restore()}
function drawNPCMarkers(){for(let n of sceneNPCs()){
 // The interaction hint already names these two targets below the scene.
 if(!debug&&(n.item==='tree'||n.item==='apple'))continue;
 let distance=Math.hypot(player.x-n.x,player.y-n.y);ctx.save();if(debug){ctx.beginPath();ctx.arc(n.x,n.y,n.radius+P.radius,0,Math.PI*2);ctx.fillStyle='#ff474755';ctx.fill();ctx.strokeStyle='#ff5757';ctx.lineWidth=2;ctx.stroke();ctx.beginPath();ctx.arc(n.x,n.y,n.talkRadius,0,Math.PI*2);ctx.strokeStyle='#48caff';ctx.setLineDash([5,4]);ctx.stroke();ctx.setLineDash([])}else if(distance<120||activeZone?.npc?.id===n.id){let x=n.x,y=n.y-Math.round(actorHeight(n)*86/82)-12;ctx.fillStyle='#132e3c';ctx.strokeStyle='#dfb977';ctx.lineWidth=1.2;ctx.font='600 12px system-ui,sans-serif';ctx.textAlign='center';let label=activeZone?.npc?.id===n.id?'E · '+n.name:n.name,w=ctx.measureText(label).width+18;ctx.fillStyle='#081b2699';ctx.fillRect(x-w/2+1,y-13,w,21);ctx.fillStyle='#183845';ctx.fillRect(x-w/2,y-16,w,21);ctx.strokeRect(x-w/2,y-16,w,21);ctx.fillStyle='#fff0bb';ctx.fillText(label,x,y-1)}ctx.restore()}}
// V27 — cinematic, skippable NPC conversations. The quest state remains authoritative.
let npcConversation=null,npcSpeechFrame=0,npcConversationDepth=0;
const npcDisplayNames={supervisor:'Camilo',receptionist:'Diana',olga:'Olga',guide:'Guía del campus',librarian:'Bibliotecaria',warehouse:'Auxiliar de inventario',coordinator:'Coordinadora',caroler:'Cantante navideño'};
const npcName=n=>npcDisplayNames[n.id]||n.name;
function resetNpcConversation(){
 PacoEncounter.end();
 if(npcSpeechFrame)cancelAnimationFrame(npcSpeechFrame);npcSpeechFrame=0;npcConversation=null;
 dlg.classList.remove('npc-cinematic','npc-speaking','npc-transcript');const nav=document.getElementById('npcDialogueNav');if(nav)nav.hidden=true;
 const opts=document.getElementById('logOptions');if(opts)opts.hidden=false;
 const body=document.getElementById('missionBody');if(body){body.removeAttribute('aria-label');body.removeAttribute('tabindex');}
}
function splitNpcText(text){
 const chunks=String(text||'').split(/\n\s*\n/).filter(Boolean),pages=[];
 // Prefer complete sentences and punctuation boundaries; never alter mission identifiers.
 for(const chunk of chunks){const words=chunk.trim().split(/\s+/);let line='';for(const word of words){if(line&&(line.length+word.length+1>205||(line.length>105&&/[.!?…]$/.test(line)))){pages.push(line);line=''}line+=(line?' ':'')+word}if(line)pages.push(line)}
 return pages.length?pages:['¡Hola, PACO!'];
}
function npcTravelInstruction(step){
 const dest=workshopGuideDestination(step);
 if(!dest||dest.kind!=='travel')return '';
 return dest.action+' El destino está señalado con una luz dorada; si queda fuera de cámara, sigue la flecha de orientación.';
}
function npcLogisticDirections(){
 const s=workshopGuideStep();if(!s)return ['¡Lo conseguiste! La medalla logística ya está registrada.'];
 const travel=npcTravelInstruction(s);
 return [s.title+'. '+s.action,s.reason,...(travel?[travel]:['Busca la luz dorada del siguiente objetivo. Pulsa E cuando estés junto a la persona o estación.'])];
}
function npcInstructionPages(n,body,labels,feedback=false){
 const id=n.id,has=l=>labels.some(x=>x.includes(l)),pages=splitNpcText(body);
 const add=(...lines)=>pages.push(...lines.flatMap(splitNpcText));
 if(feedback){if(workshopGuideStep()&&id!=='supervisor')add(...npcLogisticDirections());return pages}
 if(id==='supervisor'&&has('Pedir mazo')){add('Elige «Pedir mazo». Sal al campus y busca el manzano del sendero occidental. Ponte sobre la marca dorada junto al tronco, pulsa E y elige «Golpear el árbol».','Cuando caiga la manzana, acércate a ella, recógela y vuelve con la bibliotecaria.');return pages}
 if(id==='supervisor'){
  if(!log.found.has('camilo')&&!log.done)add('Elige «Registrar novedad logística». Después ve a Herramientas.',readerDirections,log.found.has('diana')?'Después lleva el lector a Olga, en el piso 2 de Oficinas.':'Después de recogerlo, sal al campus y busca a Diana en el piso 1 de Oficinas.');
  else if(log.scanner)add(...npcLogisticDirections());
  return pages
 }
 if(id==='receptionist'){
  if(!log.found.has('diana')&&!log.done){if(has('Registrar información de venta'))add('Elige «Registrar información de venta» para guardar la referencia CI-24 y la cantidad de seis unidades.','Ahora usa el ascensor de estas oficinas, selecciona «Piso 2» y busca a Olga en Compras. Pulsa E y pídele autorización para buscar el material.');else if(has('Buscar a Camilo'))add('Elige «Buscar a Camilo y el lector» para activar la guía del Taller. Sal al campus y sigue la señal dorada.');}
  else if(log.started)add(...npcLogisticDirections());
  if(has('Consultar documentación'))add('Para la tercera misión, elige «Consultar documentación de procesos». Podrás elegir el proceso que vas a levantar, verificar, diseñar y aprobar.');
  return pages
 }
 if(id==='olga'){
  if(!log.scanner||!log.found.has('diana'))add(...npcLogisticDirections());
  else if(!log.found.has('olga')){add('Elige «Autorizar búsqueda». Con mi autorización podrás entrar a la reserva B-02.','Regresa al piso 1 por el ascensor, sal al campus y vuelve al taller. Empieza por Recepción; pulsa E y escanea la etiqueta. Después visita A-01, A-02 y B-02 en el orden de la guía.','En B-02 escanea las dos etiquetas. No recojas nada hasta conciliar las existencias en Planificación.')}
  else add(...npcLogisticDirections());
  return pages
 }
 if(id==='warehouse'||n.celebration==='workshop'){
  add(...npcLogisticDirections());if(id==='warehouse'&&has('Consultar estantería'))add('Si ya estás en el paso A-01, elige «Consultar estantería A-01» para abrir su escáner o recoger las unidades liberadas. Si no, sigue la señal del objetivo actual.');return pages
 }
 if(id==='guide'&&has('Buscar a Milo')){add('Elige «Buscar a Milo». Entra en la biblioteca, sube por la escalera del lado derecho y busca al gato naranja en el rincón de lectura. Acércate y pulsa E para llamarlo. Regresa conmigo y elige «Devolver a Milo».');return pages}
 if(id==='guide'&&has('Devolver a Milo')){add('Elige «Devolver a Milo» para completar el encargo. Después consulta a la bibliotecaria; ambos encargos son necesarios para que aparezca el cantante.');return pages}
 if(id==='guide'&&run.library.song===1&&errand('cat')===1){add('Milo está en el archivo del segundo piso de la biblioteca. Busca al gato naranja, acércate, pulsa E y llámalo. Después vuelve conmigo.');return pages}
 if(id==='librarian'){
  if(has('Buscar la manzana'))add('Elige «Buscar la manzana». Entra al taller, habla con Camilo y elige «Pedir mazo». Sal al campus, sitúate en la marca junto al manzano y pulsa E para golpear. Recoge la fruta y vuelve a entregármela.');
  else if(has('Entregar manzana'))add('Elige «Entregar manzana». Si Milo ya está a salvo, aparecerá el cantante junto al piano. Habla con él para recibir la tercera partitura.');
  else if(!run.library.guide)add('Elige «Aceptar misión». Examina la mesa de libros y después el banquito de recepción. Interactúa con cada objeto y recoge la partitura que aparezca. Luego ve al piano.');
  else add(libraryClue(),'Cuando estés junto al piano, pulsa E. Sigue las notas resaltadas en el cuaderno; toca la primera parte y escucha la segunda.');
  return pages
 }
 if(id==='caroler'){add(propState(libraryProps[2])===2?'Ve al piano, pulsa E y toca las notas resaltadas de Jingle Bells.':'Elige «Pedir la partitura». Camina hasta el piano, pulsa E y sigue las notas resaltadas de Jingle Bells.');return pages}
 if(id==='guide'||id==='coordinator'){
  if(log.started&&!log.done)add(...npcLogisticDirections());
  else if(completeCount()===3)add('Acércate a cada pedestal para reclamar las medallas pendientes; después ve al trofeo central y pulsa E.');
  else add('Elige «'+(labels[0]||'Continuar explorando')+'». En el campus entra por la puerta de la Biblioteca, el Taller o las Oficinas. Pulsa E cerca de una persona para recibir instrucciones.');return pages
 }
 if(n.scene.startsWith('office')){if(office.process&&docStep()){const step=docStep();add(step.action);const route=npcTravelInstruction(step);if(route)add(route);return pages}
  const details={archive:'Acércate al archivo del piso 1 y pulsa E, o elige «Consultar evidencia» aquí. Registra la evidencia antes de subir al piso 2.',analyst:'Consulta Gestión de calidad, Auditoría y Procesos en el piso 2. Cuando tengas las cinco evidencias, ve a Mejoramiento continuo para validar el plan.',audit:'Elige «Consultar evidencia» para guardar el hallazgo. Busca después al profesional de procesos en el piso 2.',process:'Elige «Consultar evidencia». Completa las cinco evidencias y ve a Mejoramiento continuo para validar el plan de automatización.',executive:'Cuando el plan esté validado, acércate a Gerencia en el piso 3 y presenta el expediente. Si aún falta algo, vuelve al piso 2.'};
  if(log.started&&!log.done&&workshopGuideStep()?.scene.startsWith('office'))add('Si estás resolviendo el pedido L-024, sigue estas instrucciones:',...npcLogisticDirections());
  else if(details[id])add(details[id]);
  else add(journalObjective().clue);
  return pages
 }
 if(labels.length)add('Para continuar, elige «'+labels[0]+'». Si necesitas orientación, abre el diario de aventura desde el botón de pausa.');
 return pages
}
function withNpcConversation(n,fn){
 if(!n||n.item||npcConversationDepth)return fn();
 npcConversationDepth++;let result;
 try{result=fn()}finally{npcConversationDepth--}
 if(dlg.open&&!dlg.classList.contains('piano-mode')&&!dlg.classList.contains('score-acquired')&&!dlg.querySelector('.story-film')&&document.getElementById('workshopPanel').hidden&&document.getElementById('docPanel').hidden)presentNpcConversation(n,false);
 return result
}
function presentNpcConversation(n,feedback){
 const body=document.getElementById('missionBody'),options=document.getElementById('logOptions'),buttons=[...options.querySelectorAll('button')];
 const pages=npcInstructionPages(n,body.textContent,buttons.map(b=>b.textContent),feedback);
 const first=!feedback&&!run.met.includes(n.id)&&CampusPeople.has(n.id);
 if(first){run.met.push(n.id);pages.unshift(...PacoEncounter.intro(n));saveGame()}
 resetNpcConversation();
 const im=document.getElementById('npcPortrait');im.src=npcAssets[n.id];im.alt='Retrato de '+npcName(n);im.hidden=false;
 dlg.classList.add('npc-cinematic');PacoCinema.context();document.getElementById('npcSpeaker').textContent=npcName(n);
 document.getElementById('npcRole').textContent=n.role||'Campus EI';
 const nav=document.getElementById('npcDialogueNav');nav.hidden=false;
 npcConversation={n,pages,first,index:0,shown:0,typing:false,started:0};
 for(const b of buttons){const original=b.onclick;b.onclick=()=>{if(!npcConversation||npcConversation.index!==pages.length-1||npcConversation.typing)return;original?.call(b);if(dlg.open&&!document.getElementById('wsDialogInstruction').hidden&&!dlg.querySelector('.story-film')&&document.getElementById('workshopPanel').hidden&&!dlg.classList.contains('score-acquired')&&!dlg.classList.contains('npc-cinematic'))presentNpcConversation(n,true)}}
 if(first)PacoEncounter.start(n);
 showNpcPage(0,false);
}
function updateNpcPortrait(s,frame){
 const im=document.getElementById('npcPortrait');
 if(s.portraitFrame===frame)return;
 const url=CampusPeople.portrait(s.n.id,frame);
 if(url){im.src=url;s.portraitFrame=frame;}
}
function showNpcPage(index,instant){
 const s=npcConversation;if(!s)return;
 if(npcSpeechFrame)cancelAnimationFrame(npcSpeechFrame);npcSpeechFrame=0;
 dlg.classList.remove('npc-transcript');document.getElementById('missionBody').removeAttribute('tabindex');s.index=Math.max(0,Math.min(index,s.pages.length-1));s.shown=0;s.started=performance.now();s.typing=!instant&&!reducedMotion;
 const body=document.getElementById('missionBody'),text=s.pages[s.index];body.scrollTop=0;body.textContent=s.typing?'':text;body.setAttribute('aria-label',text);
 document.getElementById('npcPageCount').textContent=(s.index+1)+' / '+s.pages.length;document.getElementById('npcPageProgress').max=s.pages.length;document.getElementById('npcPageProgress').value=s.index+1;
 document.getElementById('npcBack').disabled=s.index===0;
 if(s.first)PacoEncounter.page(s,text,instant);
 dlg.classList.toggle('npc-speaking',s.typing);updateNpcPortrait(s,0);updateNpcControls();
 if(!s.typing)return;
 const glyphs=Array.from(text);
 let elapsed=0;
 const cues=glyphs.map(char=>{
  const at=elapsed;
  elapsed+=s.first?(/[.!?…]/.test(char)?155:/[,;:]/.test(char)?88:18):13;
  return at;
 });
 function tickSpeech(now){
  if(npcConversation!==s||!dlg.open)return;
  updateNpcPortrait(s,CampusPeople.speakingFrame(s.n.id,now-s.started,!reducedMotion));
  let count=s.shown;
  while(count<cues.length&&cues[count]<=now-s.started)count++;
  if(count!==s.shown){body.textContent=glyphs.slice(0,count).join('');s.shown=count}
  if(count<glyphs.length)npcSpeechFrame=requestAnimationFrame(tickSpeech);
  else finishNpcText(false);
 }
 npcSpeechFrame=requestAnimationFrame(tickSpeech)
}
function finishNpcText(interrupted=true){if(interrupted)PacoEncounter.silence();const s=npcConversation;if(!s)return;if(npcSpeechFrame)cancelAnimationFrame(npcSpeechFrame);npcSpeechFrame=0;s.typing=false;updateNpcPortrait(s,0);document.getElementById('missionBody').textContent=s.pages[s.index];dlg.classList.remove('npc-speaking');updateNpcControls()}
function updateNpcControls(){
 const s=npcConversation;if(!s)return;const last=s.index===s.pages.length-1,options=document.getElementById('logOptions'),hasOptions=options.children.length>0,ready=last&&!s.typing;
 options.hidden=!ready;
 const next=document.getElementById('npcNext');next.textContent=s.typing?'Mostrar texto completo':!last?'Continuar ▸':hasOptions?'Elige una acción ↓':'Entendido · volver';
 next.disabled=ready&&hasOptions;
 document.getElementById('npcSkip').hidden=ready;
 document.getElementById('npcDialogueState').textContent=s.typing?'Hablando…':ready?'Conversación lista':'Siguiente mensaje';
}
document.getElementById('npcNext').onclick=()=>{const s=npcConversation;if(!s)return;if(s.typing)return finishNpcText();if(s.index<s.pages.length-1)return showNpcPage(s.index+1,false);if(!document.getElementById('logOptions').children.length)dlg.close()};
document.getElementById('npcBack').onclick=()=>{const s=npcConversation;if(s&&s.index>0)showNpcPage(s.index-1,true)};
document.getElementById('npcSkip').onclick=()=>{const s=npcConversation;if(!s)return;showNpcPage(s.pages.length-1,true);const body=document.getElementById('missionBody');body.textContent=s.pages.join('\n\n');body.setAttribute('aria-label',body.textContent);PacoEncounter.end();s.first=false;dlg.classList.add('npc-transcript');body.tabIndex=0;body.scrollTop=0;body.focus({preventScroll:true});};
dlg.addEventListener('keydown',e=>{if(!npcConversation||e.target.closest?.('button,input,select,textarea'))return;if(e.key==='Enter'||e.key===' '){e.preventDefault();document.getElementById('npcNext').click()}});
function npcSpeak(n){return n.item?npcSpeakCore(n):withNpcConversation(n,()=>npcSpeakCore(n))}
function npcSpeakCore(n){if(n.activity)return PacoExplore.residentTalk(n);if(docNpc(n))return;if(n.id==='supervisor'&&run.library.song===1&&errand('apple')===1&&appleStage()===0)return hammerKeeperSpeak(n);if(n.item==='tree')return toolQuest(n);if(n.item)return questPickup(n);if(n.id==='guide'&&run.library.song===1&&errand('cat')<3)return questOffer('cat',n);if(n.id==='caroler')return carolerSpeak(n);if(n.id==='librarian')return libraryGuide(n);if(n.celebration)return logDialog(n.name,n.body+' '+(n.id==='team3'?'Si tienes tiempo, explora los senderos: dicen que hay pequeños recuerdos escondidos.':n.id==='team4'?'En esta planta también hay un recuerdo de mejora continua.':'Alguien dejó un pequeño recuerdo en los pasillos del taller. Puedes buscarlo sin afectar tu misión.'),[['Continuar explorando',()=>dlg.close()]]);if(['guide','receptionist','supervisor','olga'].includes(n.id))return talkStory(n);let z=map.interactions.find(z=>z.id===n.target);let text=n.body;if(n.id==='coordinator'&&completeCount()===3)text='¡Felicitaciones, PACO! Completaste los tres retos. El trofeo central ya está disponible. Tiempo total: '+timeText(campaignTime())+'.';if(n.id==='supervisor'&&log.done)text='¡Excelente trabajo! La orden está despachada. Reclama tu medalla en el Centro de Misiones.';if(n.id==='executive'&&office.done)text='Tu expediente fue aprobado. ¡Excelente trabajo, PACO!';if(n.id==='librarian'&&run.missions.library.end!==null)text='¡Has completado los dos retos de la biblioteca! Tu medalla te espera en el centro.';logDialog(n.name+' · '+n.role,text,[[n.action,()=>{if(n.id==='guide'||n.id==='coordinator')hubNpc();else if(scene==='library'){dlg.close();libraryChallenge(z)}else if(inLogistics(scene))workshopInteract(z);else if(scene.startsWith('office'))officeInteract(z)}]]);const portrait=document.getElementById('npcPortrait');portrait.src=npcAssets[n.id];portrait.hidden=false;}

let audio;let soundOn=true;function playNote(hz){if(!soundOn)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});let o=audio.createOscillator(),g=audio.createGain();o.type='triangle';o.frequency.value=hz;g.gain.setValueAtTime(.12,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.65);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.7)}catch(e){message.textContent='Audio no disponible en este navegador.'}}
function newWorkshopLog(){return {started:false,found:new Set(),scanner:false,scans:[],cargo:[],packed:[],sealed:false,label:false,loaded:false,reconciled:false,picked:false,done:false}}
const log=newWorkshopLog();let workshopTimer=0,workshopArt={};
const logSteps=['Recepción','Estantería A-01','Estantería A-02','Conciliación','Alistamiento','Despacho'];
// Count the tasks before the reward, including physical collection.
function logCount(){return workshopGuideSteps.slice(0,-1).filter(step=>step[6]()).length}
const workshopGuideSteps=[
 ['camilo','workshop','supervisor','Habla con Camilo','Ve a la terminal de la izquierda. Pulsa E junto a Camilo y elige «Registrar novedad logística».','El pedido L-024 requiere seis conectores CI-24.',()=>log.found.has('camilo')],
 ['reader','workshop','log_tools','Recoge el lector',readerDirections,'El lector vincula las etiquetas con la orden L-024.',()=>log.scanner],
 ['diana','office1','receptionist','Confirma el pedido con Diana','Sal al campus, entra en Oficinas (piso 1), busca a Diana y elige «Registrar información de venta».','Necesitamos confirmar la referencia CI-24 y las seis unidades solicitadas.',()=>log.found.has('diana')],
 ['olga','office2','olga','Solicita autorización a Olga','Sube al piso 2 por el ascensor. Habla con Olga en Compras y elige «Autorizar búsqueda».','Olga conoce la ubicación de las dos unidades que faltan.',()=>log.found.has('olga')],
 ['recepcion','workshop','log_recepcion','Verifica mercancía en recepción','Regresa al taller. Ve a Recepción y pulsa E. Selecciona «Escanear etiqueta» y espera el resultado.','Las dos unidades en cuarentena no se pueden despachar.',()=>log.found.has('recepcion')],
 ['a01','warehouse','log_a01','Escanea la estantería A-01','Acércate a A-01, pulsa E y escanea su etiqueta. Lee la referencia, cantidad y estado.','Comprueba cuántos conectores están liberados en esta ubicación.',()=>log.found.has('a01')],
 ['a02','warehouse','log_a02','Comprueba la ubicación A-02','Ve a A-02 y escanea la etiqueta de la ubicación, aunque esté vacía.','El registro de una ubicación vacía también es evidencia de inventario.',()=>log.found.has('a02')],
 ['b02','warehouse','log_b02','Localiza las dos unidades faltantes','Ve a B-02 y escanea las DOS etiquetas, una por una. Espera el resultado de ambas.','Distingue la referencia CI-24 liberada de la referencia que no corresponde al pedido.',()=>log.found.has('b02')],
 ['plan','warehouse','log_plan','Concilia las existencias','Ve a Planificación. Compara las columnas Sistema, Físico y Estado. Usa + y − para ajustar las cantidades y pulsa «Validar conciliación».','Suma únicamente CI-24 liberados; cuenta por separado los CI-24 en cuarentena.',()=>log.reconciled],
 ['pick-a','warehouse','log_a01','Recoge las unidades de A-01','Vuelve a A-01. En «Recogida física», pulsa cada conector disponible hasta recoger las cuatro unidades.','Cada unidad tiene un identificador único. No es posible duplicarla.',()=>log.cargo.filter(x=>x.startsWith('A01')).length===4],
 ['pick-b','warehouse','log_b02','Recoge las unidades de B-02','Ve a B-02. En «Recogida física», pulsa los dos conectores disponibles.','Al completar las seis unidades se habilitará el empaque.',()=>log.cargo.filter(x=>x.startsWith('B02')).length===2],
 ['pack','workshop','log_pick','Empaca los seis conectores','Ve a Alistamiento. Pulsa los seis espacios de la caja hasta que todos estén llenos.','La caja debe contener las seis unidades recogidas, ni una más ni una menos.',()=>log.picked],
 ['seal','workshop','log_pick','Sella la caja','En la misma mesa de Alistamiento, pulsa «Sellar caja» y espera la confirmación.','No se permite cerrar una caja incompleta.',()=>log.sealed],
 ['label','workshop','log_pick','Imprime la etiqueta','Pulsa «Imprimir etiqueta» en Alistamiento. Comprueba el pedido L-024, referencia y lotes.','La etiqueta conserva la trazabilidad del pedido.',()=>log.label],
 ['load','workshop','log_dispatch','Carga el vehículo','Lleva la caja a Despacho. Pulsa E y después «Cargar pedido». Espera a que termine la animación.','La mercancía debe estar empacada, sellada y etiquetada antes de cargarla.',()=>log.loaded],
 ['send','workshop','log_dispatch','Autoriza la salida','En Despacho, pulsa «Confirmar despacho» y observa la salida del vehículo.','Has completado el ciclo logístico sin liberar material en cuarentena.',()=>log.done],
 ['reward','hub','hub_workshop','Reclama tu medalla logística','Regresa al campus y entra al Centro de Misiones. Acércate al pedestal del taller y elige «Reclamar medalla».','¡El pedido salió completo! Tu recompensa queda registrada.',()=>run.missions.workshop.claimed]
];
let workshopBeaconEnabled=true;
function workshopGuideStep(){const i=workshopGuideSteps.findIndex(s=>!s[6]());if(i<0)return null;const [id,scene,target,title,action,reason]=workshopGuideSteps[i];return {id,scene,target,title,action,reason,index:i+1,total:workshopGuideSteps.length}}
function nextLog(){const s=workshopGuideStep();return s?s.action:'¡Misión logística completada! Medalla obtenida.'}
function workshopGuideActive(){
 if(!ready||run.missions.workshop.claimed)return false;
 if(scene.startsWith('library'))return false;
 if(scene==='workshop'&&run.library.song===1&&errand('apple')===1&&appleStage()===0&&!log.started)return false;
 if(inLogistics(scene))return true;
 if(!log.started)return false;
 if(scene==='hub')return log.done;
 if(scene==='campus'&&run.library.guide&&!run.library.music)return false;
 if(scene.startsWith('office')&&office.started&&!office.done&&inLogistics(workshopGuideStep()?.scene)&&log.found.has('olga'))return false;
 return scene==='campus'||scene.startsWith('office')
}
// Derive every stop from the saved quest facts. Either errand can be done first.
function musicTrail(){
 const L=run.library,cat=errand('cat'),apple=errand('apple'),stage=appleStage();
 const stops=[];
 function add(scene,target,title,action,done){stops.push({scene,target,title,action,done})}
 add('library','librarian','Habla con la bibliotecaria','Búscala en recepción, a la izquierda. Pulsa E y elige «Aceptar misión».',L.guide);
 for(const p of libraryProps.slice(0,2)){
  add('library',p.zone,p.title,p.clue+' Pulsa E y elige «'+p.action+'».',propState(p)>0);
  add('library',p.zone,'Recoge la hoja descubierta','Vuelve a pulsar E en el mismo lugar y elige «Recoger partitura».',propState(p)===2);
 }
 add('library','piano','Toca Noche de paz','Ve al piano bajo el ventanal y toca las notas iluminadas en orden.',L.song>0);
 const milo=()=>{
  add('campus','guide','Pregunta por Milo','En la plaza central, habla con el guía y elige «Buscar a Milo».',cat>=1);
  add('library2','quest_cat','Encuentra a Milo','Busca al gato en el rincón inferior izquierdo del archivo. Pulsa E y elige «Llamar a Milo».',cat>=2);
  add('campus','guide','Devuelve a Milo','Lleva a Milo al guía de la plaza y elige «Devolver a Milo».',cat===3);
 };
 const fruit=()=>{
  add('library','librarian','Pregunta por el coro','Habla con la bibliotecaria y elige «Buscar la manzana».',apple>=1);
  add('workshop','supervisor','Pide el mazo a Camilo','Busca a Camilo a la izquierda del taller. Pulsa E y elige «Pedir mazo».',stage>=1||apple>=2);
  add('campus','quest_tree','Baja la manzana','En el sendero izquierdo, sitúate en la marca junto al tronco y elige «Golpear el árbol».',stage>=2||apple>=2);
  add('campus','quest_apple','Recoge la manzana','Espera a que caiga. Acércate a la fruta y elige «Recoger manzana».',apple>=2);
  add('library','librarian','Entrega la manzana','Vuelve a recepción y elige «Entregar manzana».',apple===3);
 };
 if(apple>0&&cat<3&&cat<2){fruit();milo()}else{milo();fruit()}
 add('library','caroler','Encuentra al cantante','Junto al piano, habla con el cantante y elige «Pedir la partitura».',propState(libraryProps[2])===2);
 add('library','piano','Completa el concierto','Toca Jingle Bells siguiendo las notas de la tercera partitura.',L.music);
 add('hub','hub_library','Reclama tu medalla musical','Ve al pedestal de la biblioteca y pulsa E para reclamar la medalla.',run.missions.library.claimed);
 return stops;
}
function musicStep(){
 const trail=musicTrail(),s=run.library.music?trail.at(-1):trail.find(q=>!q.done);
 return !s||s.done?null:{...s,music:true,index:trail.filter(q=>q.done).length+1,total:trail.length};
}
function missionObjective(){
 if(!ready)return null;
 const L=run.library;
 if(scene.startsWith('library')||scene==='workshop'&&L.song===1&&errand('apple')===1&&appleStage()<=1||
    scene==='campus'&&L.guide&&!L.music||scene==='hub'&&L.music&&!run.missions.library.claimed)return musicStep();
 if(scene.startsWith('office')&&log.started&&!log.done&&(!office.started||workshopGuideStep()?.scene.startsWith('office')))return workshopGuideStep();
 if(docGuideActive())return docStep();
 if(workshopGuideActive())return workshopGuideStep();
 if(scene==='campus'&&L.music&&!run.missions.library.claimed)return musicStep();
 return null;
}
// Keep the existing mission priority and use the campaign companion only
// when the current scene has no active mission. This never starts a mission.
function currentObjective(){
 if(!ready)return null;
 return missionObjective()||PacoGuide.fallback({scene,missions:run.missions,grandClaimed:run.grandClaimed,
  steps:{library:musicStep(),workshop:workshopGuideStep(),office:docStep()}});
}
function guideDone(s){
 if(s.campaign)return s.done||0;
 if(s.music)return musicTrail().filter(q=>q.done).length;
 if(s.phase)return docSteps().filter(q=>q.done).length;
 return workshopGuideSteps.filter(q=>q[6]()).length;
}
function musicHelp(s){
 const p=wsPanel('Las notas de la Navidad',s.action);
 const route=workshopGuideDestination(s);
 if(route?.kind==='travel')p.append(wsNode('p','ws-guide-current',route.action));
 const list=wsNode('ol','ws-guide-list');
 for(const step of musicTrail()){
  const current=!step.done&&step.title===s.title&&step.target===s.target;
  const row=wsNode('li',step.done?'done':current?'current':'pending');
  row.append(wsNode('strong','',step.done||current?step.title:'Por descubrir'),wsNode('span','',step.done?'Completado':current?'En curso':'Pendiente'));
  list.append(row);if(current)break;
 }
 p.append(list,wsButton('Seguir la señal',()=>{workshopBeaconEnabled=true;dlg.close()},'ws-primary'));
}
function workshopGuideDestination(s=workshopGuideStep()){
 if(!s||s.complete||!s.target)return null;
 let id=s.target,kind='objective',label=s.title,action=s.action;
 if(scene!==s.scene){
  if(scene==='library2'){id='library_down';label='Bajar a recepción';action='Usa la escalera de la derecha para volver al primer piso.'}
  else if(scene==='library'&&s.scene==='library2'){id='library_up';label='Subir al archivo';action='Ve a la escalera de la derecha y pulsa E para subir al segundo piso.'}
  else if(scene==='warehouse'){
   id='leave_stock';label='Volver al taller';action='Cruza el portón sur con E para regresar al taller.';
  }else if(scene==='workshop'&&s.scene==='warehouse'){
   id='enter_stock';label='Bodega';action='Ve al portón norte que dice BODEGA y pulsa E para entrar.';
  }else if(scene==='campus'){id=s.scene.startsWith('library')?'biblioteca':s.scene.startsWith('office')?'oficinas':s.scene==='hub'?'centro':'taller';label='Entra a '+(id==='biblioteca'?'Biblioteca':id==='oficinas'?'Oficinas':id==='centro'?'Centro de Misiones':'Taller');action='Camina hasta la entrada iluminada y pulsa E.'}
  else if(scene.startsWith('office')&&(s.scene.startsWith('office')||scene!=='office1')){id='office_elevator';const floor=s.scene.startsWith('office')?Number(s.scene.slice(-1)):1;label='Ascensor · piso '+floor;action='Acércate al ascensor, pulsa E y selecciona Piso '+floor+'.'}
  else {id='salida';label='Sal al campus';action='Camina hasta la salida iluminada y pulsa E. Después sigue la nueva señal.'}
  kind='travel'
 }
 const npc=sceneNPCs().find(n=>n.id===id);
 if(npc)return {id,kind,label,action,x:npc.x,y:npc.y,npc:true,height:actorHeight(npc)};
 const z=map.interactions.find(q=>q.id===id);
 return z?{id,kind,label,action,x:z.x+z.w/2,y:z.y+z.h/2,npc:false,w:z.w,h:z.h}:null
}
// Reuse the authoritative interaction and collision tests for every room.
let missionRouteCache=null,missionRouteAt=-Infinity;
function planMissionRoute(dest,start={x:player.x,y:player.y}){
 if(!dest)return null;
 const n=dest.npc?sceneNPCs().find(q=>q.id===dest.id):null;
 const z=dest.npc?null:map.interactions.find(q=>q.id===dest.id);
 if(!n&&!z)return null;
 const goal=(x,y)=>n?Math.hypot(x-n.x,y-n.y)<=n.talkRadius+NPC_EXTRA_REACH&&!!actorApproach(n,x,y):
   portalDistance(z,x,y)<=(portalSpec(z.id)?PORTAL_REACH:OBJECT_REACH)&&!!objectApproach(z,x,y);
 return PacoMissionRoute.plan(start,{x:dest.x,y:dest.y,reach:z?Math.hypot(z.w,z.h)/2+PORTAL_REACH:100},(x,y)=>!isBlocked(x,y),portalClearPath,goal,{width:W,height:map.viewHeight||H});
}
function missionRoute(dest){
 const now=performance.now(),key=scene+':'+dest.id+':'+dest.kind;
 if(missionRouteCache?.key!==key||Math.hypot(player.x-missionRouteCache.x,player.y-missionRouteCache.y)>28&&now-missionRouteAt>650||now-missionRouteAt>2600){
  // A bounded search never changes the player's location. Unreachable goals
  // fall back to the original compass and explicit written instructions.
  missionRouteAt=now;missionRouteCache={key,x:player.x,y:player.y,path:planMissionRoute(dest)};
 }
 return missionRouteCache.path;
}
function drawMissionRoute(){
 if(PacoExplore.fishingActive||PacoClick.active||!workshopBeaconEnabled||debug||transition||dlg.open||pauseDialog.open)return;
 const dest=activeGuideDestination();if(!dest)return;
 const path=missionRoute(dest);if(!path||path.length<2)return;
 // Avoid showing a stale or newly blocked segment near a moving NPC.
 let closest=0;
 for(let i=1;i<path.length;i++)if(Math.hypot(path[i].x-player.x,path[i].y-player.y)<Math.hypot(path[closest].x-player.x,path[closest].y-player.y))closest=i;
 const route=[{x:player.x,y:player.y}];
 for(const point of path.slice(Math.max(1,closest))){const prev=route.at(-1);if(!portalClearPath(prev.x,prev.y,point.x,point.y))break;route.push(point);if(route.length>=6)break;}
 if(route.length<2)return;
 const marks=PacoMissionRoute.markers(route,230,23),phase=reducedMotion?0:performance.now()/1000;
 for(const m of marks){
  if(isBlocked(m.x,m.y))continue;
  ctx.save();pacoClipActor(ctx,depthRegions,m.y,{left:m.x-15,right:m.x+15,top:m.y-10,bottom:m.y+10},m.x);
  PacoKraft.trail(ctx,m,'guide',phase);ctx.restore();
 }
}
const guideTracker=PacoGuide.createTracker();
let guideTickAt=-Infinity,guideClockAt=-Infinity;
function updateGuideClock(force=false){
 const t=performance.now();if(!ready||!force&&t-guideClockAt<240)return;guideClockAt=t;
 const goal=currentObjective(),clock=PacoGuide.clock(goal,run.missions,campaignTime(),
  Object.fromEntries(missionIds.map(id=>[id,missionTime(id)])));
 const root=document.getElementById('pacoMissionClock');root.hidden=false;
 textIf(document.getElementById('pacoClockName'),clock.name+' · '+clock.state);
 textIf(document.getElementById('pacoClockMission'),clock.mission);
 textIf(document.getElementById('pacoClockTotal'),clock.total);
 for(const node of document.querySelectorAll('.paco-dialog-clock')){
  node.hidden=false;textIf(node.querySelector('span'),clock.name+' · '+clock.mission);
  textIf(node.querySelector('strong'),'Total '+clock.total);
 }
}
function updateWorkshopGuide(force=false){
 const panel=document.getElementById('workshopGuide'),t=performance.now(),visible=ready&&!PacoExplore.fishingActive&&!dlg.open&&!pauseDialog.open&&!transition;
 panel.hidden=!visible;
 if(!visible)return;
 if(!force&&t-guideTickAt<180)return;guideTickAt=t;
 const s=currentObjective();panel.hidden=!s;if(!s)return;
 const target=workshopGuideDestination(s),kind=PacoGuide.kind(s),done=guideDone(s);
 const route=!!(workshopBeaconEnabled&&missionRouteCache?.key===scene+':'+target?.id+':'+target?.kind&&missionRouteCache.path?.length>1);
 const zoneId=activeZone?.npc?.id||activeZone?.id;
 const advice=guideTracker.update(s,{runId:run.id,time:t,completed:done,target,zoneId,route,beacon:workshopBeaconEnabled,moving:player.moving,click:PacoClick.mode==='click'});
 panel.dataset.state=advice.state;
 textIf(document.getElementById('wsGuideMission'),PacoGuide.labels[kind]);
 textIf(document.getElementById('wsGuideStep'),s.complete?'Medallas y trofeo':s.campaign?'Recompensa final':s.phase?'Etapa '+s.phase+'/4 · Paso '+s.index+'/'+s.total:'Paso '+s.index+'/'+s.total);
 const icon=document.getElementById('wsGuideIcon'),asset='./assets/'+PacoGuide.assets[kind];if(icon.getAttribute('src')!==asset)icon.setAttribute('src',asset);
 textIf(document.getElementById('wsGuideTitle'),s.title);
 textIf(document.getElementById('wsGuideAction'),target?.action||s.action);
 textIf(document.getElementById('wsGuideTarget'),advice.status);
 const coach=document.getElementById('wsGuideCoachBox');coach.dataset.tone=advice.tone;
 textIf(document.getElementById('wsGuideCoachLabel'),advice.tone==='success'?'PROGRESO REGISTRADO':advice.tone==='hint'?'PISTA DEL GUÍA':'TU GUÍA');
 textIf(document.getElementById('wsGuideCoach'),advice.comment);
 const progress=document.getElementById('wsGuideProgress');progress.max=s.total;progress.value=Math.min(s.total,done);
 textIf(document.getElementById('wsGuideProgressText'),Math.min(s.total,done)+'/'+s.total+' hechos');
 const toggle=document.getElementById('wsGuideLight');toggle.setAttribute('aria-pressed',String(workshopBeaconEnabled));textIf(toggle,workshopBeaconEnabled?'Ruta: sí':'Ruta: no');
}
function openWorkshopGuide(){
 const goal=currentObjective();
 if(!goal||transition||dlg.open||pauseDialog.open)return;
 if(goal.campaign){
  const p=wsPanel('Cuaderno de aventura',goal.action);
  const list=wsNode('ol','ws-guide-list');
  for(const id of missionIds){const m=run.missions[id],row=wsNode('li',m.claimed?'done':m.end!==null?'current':'pending');
   row.append(wsNode('strong','',missionNames[id]),wsNode('span','',m.claimed?'Medalla obtenida':m.end!==null?'Medalla disponible':m.start!==null?'En curso':'Pendiente'));list.append(row);}
  p.append(list,wsButton('Volver al juego',()=>{workshopBeaconEnabled=true;dlg.close()},'ws-primary'));return;
 }
 if(goal.music)return musicHelp(goal);
 if(goal.phase)return docHelp();
 const s=goal;
 const p=wsPanel('Guía de aventura · Orden L-024','Sigue estos pasos en orden. No necesitas memorizar nada: la guía se actualiza al completar cada actividad. Pulsa E cerca de una persona o estación para interactuar.');
 const current=wsNode('div','ws-guide-current');current.append(wsNode('span','ws-guide-kicker','PASO '+s.index+' / '+s.total),wsNode('h3','',s.title),wsNode('p','',s.action),wsNode('small','',s.reason));p.append(current);
 const destination=workshopGuideDestination(s);if(destination){const travel=wsNode('div','ws-guide-current ws-guide-travel');travel.append(wsNode('strong','','Cómo llegar ahora · '+destination.label),wsNode('p','',destination.action));p.append(travel)}
 const list=wsNode('ol','ws-guide-list');for(let i=0;i<workshopGuideSteps.length;i++){const step=workshopGuideSteps[i],li=wsNode('li',step[6]()?'done':i+1===s.index?'current':'pending');li.append(wsNode('strong','',(i+1)+'. '+step[3]),wsNode('span','',step[6]()?'Completado':i+1===s.index?'En curso':'Pendiente'));list.append(li)}p.append(list);
 p.append(wsButton('Activar luz y volver al juego',()=>{workshopBeaconEnabled=true;dlg.close()},'ws-primary'));
}
document.getElementById('wsGuideHelp').onclick=openWorkshopGuide;
document.getElementById('wsGuideLight').onclick=()=>{workshopBeaconEnabled=!workshopBeaconEnabled;updateWorkshopGuide(true);canvas.focus()};
document.getElementById('wsGuideHint').onclick=()=>{guideTracker.hint(performance.now());updateWorkshopGuide(true);canvas.focus()};
document.getElementById('wsGuideCollapse').onclick=()=>{
 const panel=document.getElementById('workshopGuide'),button=document.getElementById('wsGuideCollapse');
 const collapsed=panel.dataset.collapsed!=='true';panel.dataset.collapsed=String(collapsed);
 button.setAttribute('aria-expanded',String(!collapsed));button.setAttribute('aria-label',collapsed?'Expandir guía':'Minimizar guía');button.textContent=collapsed?'+':'−';canvas.focus();
};
function guideWorkshopDialog(){
 const s=workshopGuideStep();if(!s)return;const banner=document.getElementById('wsDialogInstruction');banner.hidden=false;
 textIf(document.getElementById('wsDialogStep'),'SIGUIENTE OBJETIVO · '+s.index+'/'+s.total);
 textIf(document.getElementById('wsDialogTitle'),s.title);textIf(document.getElementById('wsDialogAction'),s.action);
}

function updateLogHud(){if(scene==='hub'){hubHud();return}let h=document.getElementById('logHud');h.hidden=scene!=='workshop';if(scene.startsWith('office')){officeHud();return}if(!h.hidden){h.innerHTML='<strong>ORDEN L-024 · '+logCount()+'/'+(workshopGuideSteps.length-1)+'</strong>'+nextLog()+'<div class="bar"><i style="width:'+logCount()/(workshopGuideSteps.length-1)*100+'%"></i></div>'}}
function logDialog(title,body,choices=[]){resetWorkshopUI();resetPianoUI();setDialogStyle(title);scoreReveal=null;dlg.classList.remove('score-acquired');dlg.querySelectorAll('.story-film').forEach(n=>n.remove());document.getElementById("npcPortrait").hidden=true;releaseMovement();document.getElementById('missionTitle').textContent=title;document.getElementById('missionBody').textContent=body;document.getElementById('pianoKeys').hidden=true;document.getElementById('pianoKeys').style.display='none';let el=document.getElementById('logOptions');el.replaceChildren();for(const [label,fn] of choices){let b=document.createElement('button');b.textContent=label;b.onclick=()=>{fn();updateLogHud();saveGame()};el.append(b)}if(!dlg.open)dlg.showModal();updateLogHud();saveGame()}
function logFeedback(title,body){logDialog(title,body);guideWorkshopDialog();dlg.classList.add('workshop-mode')}
// V25 · Workshop adventure. Each released unit has a unique identity.
const workshopStock={recepcion:[{id:'R-Q',ref:'CI-24',qty:2,status:'Cuarentena',lot:'Q-014'}],a01:[{id:'A-01',ref:'CI-24',qty:4,status:'Liberado',lot:'A-024'}],a02:[{id:'A-02',ref:'CI-24',qty:0,status:'Sin existencias',lot:'A-025'}],b01:[{id:'B-01',ref:'CB-12',qty:8,status:'Liberado',lot:'C-012'}],b02:[{id:'B-42',ref:'CI-42',qty:2,status:'Cuarentena',lot:'Q-042'},{id:'B-24',ref:'CI-24',qty:2,status:'Liberado',lot:'B-024'}]};
const workshopUnits=['A01-1','A01-2','A01-3','A01-4','B02-1','B02-2'];
const requiredStock=['diana','camilo','olga','recepcion','a01','a02','b02'];
function resetWorkshopUI(){PacoCinema.clearDialog();dlg.querySelectorAll('.explore-portrait,.explore-fishing').forEach(n=>n.remove());dlg.querySelectorAll('.mission-inspection').forEach(n=>n.remove());dlg.classList.remove('premium-reward-dialog','paco-ending');dlg.querySelectorAll('.paco-ending-awards').forEach(n=>n.remove());dlg.querySelectorAll('.premium-reward').forEach(n=>n.remove());docResetUI();resetNpcConversation();document.getElementById('wsDialogInstruction').hidden=true;clearTimeout(workshopTimer);workshopTimer=0;const p=document.getElementById('workshopPanel');if(p){p.hidden=true;p.replaceChildren()}dlg.classList.remove('workshop-mode')}
function wsNode(tag,cls='',txt=''){const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n}
function wsImg(name,alt=''){const n=wsNode('img','workshop-art');n.src='assets/log-'+name+'.svg';n.alt=alt;return n}
function wsButton(text,fn,cls=''){const b=wsNode('button','ws-button '+cls,text);b.type='button';b.onclick=fn;return b}
function wsPanel(title,body){logDialog(title,body);const p=document.getElementById('workshopPanel');p.hidden=false;dlg.classList.add('workshop-mode');return p}
function wsStatus(p,text){let n=p.querySelector('.ws-status');if(!n){n=wsNode('p','ws-status');n.setAttribute('role','status');p.append(n)}n.textContent=text;guideWorkshopDialog();return n}
function wsAnimate(p,ms,done){if(workshopTimer)return;const buttons=[...p.querySelectorAll('button')],disabled=buttons.map(b=>b.disabled);buttons.forEach(b=>b.disabled=true);p.classList.add('ws-running');workshopTimer=setTimeout(()=>{workshopTimer=0;if(!dlg.open||p.hidden)return;p.classList.remove('ws-running');buttons.forEach((b,i)=>b.disabled=disabled[i]);done()},reducedMotion?Math.min(ms,180):ms)}
function wsScan(id){
 if(!log.scanner)return logFeedback('Lector necesario',nextLog());
 if(!log.found.has('olga'))return logFeedback('Falta la autorización de Compras','Antes de iniciar el inventario, confirma el pedido y solicita acceso a la reserva.');
 if(id==='b02'&&!['diana','camilo','olga'].every(k=>log.found.has(k)))return logFeedback('Reserva cerrada','Necesitas la autorización de Olga.');
 const requiredScanOrder=['recepcion','a01','a02','b02'];
 const pendingScan=requiredScanOrder.find(k=>!log.found.has(k));
 if(requiredScanOrder.includes(id)&&!log.found.has(id)&&id!==pendingScan)return logFeedback('Primero, la ubicación indicada',nextLog());
 const records=workshopStock[id],p=wsPanel('Escáner · '+id.toUpperCase(),'1. Pulsa «Escanear etiqueta». 2. Espera a que termine la lectura. 3. Revisa la referencia, el lote, la cantidad y el estado. '+(id==='b02'?'Escanea ambas etiquetas antes de continuar.':'Cuando termine la lectura, sigue el siguiente objetivo.'));
 const tracker=wsNode('section','mission-field-card'),readCount=wsNode('strong'),readProgress=wsNode('progress');
 readProgress.max=records.length;readProgress.setAttribute('aria-label','Etiquetas verificadas en esta ubicación');
 tracker.append(wsNode('small','','LECTOR VINCULADO · ORDEN L-024'),readCount,readProgress);
 const refreshScanner=()=>{const count=records.filter(r=>log.scans.includes(r.id)).length;readCount.textContent=count+' / '+records.length+' etiquetas verificadas';readProgress.value=count;tracker.classList.toggle('complete',count===records.length);};
 refreshScanner();p.append(tracker);
 const grid=wsNode('div','ws-scan-grid');p.append(grid);
 for(const r of records){
  const card=wsNode('section','ws-scan-card');card.append(wsImg(id==='a02'?'empty':'box'),wsNode('strong','','Etiqueta '+r.id));
  const bar=wsNode('div','ws-barcode');for(let i=0;i<29;i++){const line=wsNode('i');line.style.width=(i%4===0?3:1)+'px';bar.append(line)}bar.append(wsNode('span','ws-beam'));card.append(bar);
  const result=wsNode('div','ws-scan-result');card.append(result);
  const show=()=>result.replaceChildren(wsNode('strong','',r.ref+' · '+r.qty+' unidades'),wsNode('small','','Lote '+r.lot),wsNode('span','ws-state '+(r.status==='Liberado'?'good':r.status==='Cuarentena'?'hold':'empty'),r.status));
  if(log.scans.includes(r.id))show();
  const b=wsButton(log.scans.includes(r.id)?'Volver a escanear':'Escanear etiqueta',()=>{card.classList.add('scanning');wsStatus(p,'Leyendo etiqueta…');wsAnimate(p,850,()=>{card.classList.remove('scanning');if(!log.scans.includes(r.id))log.scans.push(r.id);if(records.every(k=>log.scans.includes(k.id)))log.found.add(id);show();refreshScanner();PacoSound.foley('scanner',r.status==='Liberado'?1:.65);wsStatus(p,r.status==='Cuarentena'?'Material segregado. No se puede recoger.':r.status==='Sin existencias'?'Ubicación vacía confirmada.':'Lectura registrada. '+nextLog());saveGame();updateJournal();b.textContent='Volver a escanear';if(log.reconciled&&['a01','b02'].includes(id))wsPickButtons(p,id)})});
  card.append(b);grid.append(card)
 }
 if(log.reconciled&&['a01','b02'].includes(id))wsPickButtons(p,id)
}
function wsPickButtons(p,id){
 p.querySelector('.ws-pick-list')?.remove();const list=wsNode('section','ws-pick-list'),units=workshopUnits.filter(x=>x.startsWith(id==='a01'?'A01':'B02'));list.append(wsNode('h3','','Recogida física · '+id.toUpperCase()));const cargo=wsNode('div','mission-cargo');cargo.setAttribute('aria-label','Carro: '+log.cargo.length+' de 6 unidades');for(const u of workshopUnits){const slot=wsNode('span',log.cargo.includes(u)?'filled':'',log.cargo.includes(u)?'✓':'·');slot.title=u;cargo.append(slot)}list.append(cargo,wsNode('small','','Carro de alistamiento · '+log.cargo.length+'/6 unidades liberadas'));const row=wsNode('div','ws-unit-grid');list.append(row);
 for(const u of units){const b=wsButton('',()=>{if(!log.reconciled||log.cargo.includes(u)||log.cargo.length>=6)return;log.cargo.push(u);const art=b.querySelector('img');beginItemReveal(art?.complete&&art.naturalWidth?art:PacoTreasureArt.sprite('token'),'collect',true);saveGame();updateJournal();wsPickButtons(p,id);wsStatus(p,'Unidad '+u+' recogida. '+log.cargo.length+'/6 en el carro.')},'ws-unit');b.append(wsImg('connector'),wsNode('span','',u),wsNode('small','',log.cargo.includes(u)?'Recogida':'Recoger'));b.disabled=log.cargo.includes(u);row.append(b)}
 p.append(list)
}
function wsReconcile(){
 if(!requiredStock.every(k=>log.found.has(k)))return logFeedback('Conciliación pendiente',nextLog());
 const p=wsPanel('Terminal · Conciliación L-024','1. Revisa el inventario FÍSICO de cada fila. 2. Suma por separado las unidades liberadas y las que están en cuarentena. 3. Ajusta ambos contadores con + y −. 4. Pulsa Validar conciliación.');
 const table=wsNode('div','ws-ledger');for(const [loc,system,physical,status] of [['UBICACIÓN','SISTEMA','FÍSICO','ESTADO'],['A-01','4','4','Liberado'],['A-02','2','0','Vacío'],['B-02','0','2','Liberado'],['Recepción','2','2','Cuarentena']]){const row=wsNode('div','ws-ledger-row');for(const text of [loc,system,physical,status])row.append(wsNode('span','',text));table.append(row)}p.append(table);
 const fields=wsNode('div','ws-qty-grid');p.append(fields);const counters={};
 for(const [key,label,initial] of [['free','Unidades liberadas',log.reconciled?6:0],['hold','Unidades en cuarentena',log.reconciled?2:0]]){const box=wsNode('div','ws-counter'),row=wsNode('div','ws-stepper'),value=wsNode('output','',String(initial));counters[key]=initial;const adjust=delta=>{counters[key]=Math.max(0,Math.min(8,counters[key]+delta));value.textContent=String(counters[key])};const minus=wsButton('−',()=>adjust(-1)),plus=wsButton('+',()=>adjust(1));minus.setAttribute('aria-label','Restar '+label);plus.setAttribute('aria-label','Sumar '+label);minus.dataset.count=key+'-minus';plus.dataset.count=key+'-plus';row.append(minus,value,plus);box.append(wsNode('strong','',label),row);fields.append(box)}
 const validate=wsButton('Validar conciliación',()=>{if(counters.free!==6||counters.hold!==2){wsStatus(p,'Aún no coincide. Vuelve a sumar las cantidades de las filas liberadas y registra aparte la cuarentena. Puedes corregir los contadores sin perder el avance.');return}log.reconciled=true;saveGame();updateJournal();playNote(783.99);wsStatus(p,'¡Conciliación correcta! Regresa a A-01 y B-02 para recoger las seis unidades.')},'ws-primary');validate.id='wsValidate';p.append(validate)
}
function wsPack(){
 if(!log.reconciled||log.cargo.length!==6)return logFeedback('Alistamiento bloqueado',nextLog());
 const p=wsPanel('Mesa de empaque · L-024','1. Pulsa cada uno de los seis espacios de la caja para colocar su conector. 2. Cuando estén todos llenos, pulsa Sellar caja. 3. Imprime la etiqueta y revisa el pedido. 4. Vuelve al mapa y ve a Despacho.');
 const draw=()=>{p.replaceChildren();const head=wsNode('div','ws-pack-heading');head.append(wsImg(log.sealed?'sealed':'open-box'),wsNode('strong','',log.packed.length+'/6 unidades empacadas'));p.append(head);const slots=wsNode('div','ws-pack-grid');
  for(const u of workshopUnits){const filled=log.packed.includes(u),b=wsButton('',()=>{if(log.sealed||!log.cargo.includes(u)||log.packed.includes(u))return;log.packed.push(u);log.picked=log.packed.length===6;saveGame();updateJournal();PacoSound.foley('box');draw()},'ws-slot '+(filled?'filled':''));b.dataset.unit=u;b.append(wsImg('connector'),wsNode('span','',filled?'✓ '+u:'Colocar '+u));b.disabled=filled||log.sealed;slots.append(b)}p.append(slots);
  const actions=wsNode('div','ws-pack-actions');const seal=wsButton(log.sealed?'Caja sellada ✓':'Sellar caja',()=>{if(log.packed.length!==6||log.sealed)return;wsAnimate(p,700,()=>{log.sealed=true;PacoSound.foley('tape');saveGame();updateJournal();draw();wsStatus(p,'Caja sellada. Imprime la etiqueta.')})},'ws-primary');seal.id='wsSeal';seal.disabled=!log.picked||log.sealed;
  const print=wsButton(log.label?'Etiqueta colocada ✓':'Imprimir etiqueta',()=>{if(!log.sealed||log.label)return;const printer=wsImg('printer');printer.classList.add('ws-printing');p.prepend(printer);wsAnimate(p,900,()=>{log.label=true;saveGame();updateJournal();playNote(783.99);draw();wsStatus(p,'Etiqueta L-024 impresa y colocada. Lleva el pedido a despacho.')})},'ws-primary');print.id='wsPrint';print.disabled=!log.sealed||log.label;actions.append(seal,print);p.append(actions);
  if(log.label){const label=wsNode('div','ws-shipping-label');label.append(wsNode('strong','','EI · L-024'),wsNode('span','','CI-24 × 6 · LIBERADO'),wsNode('small','','LOTE A-024 / B-024'));p.append(label)}
 };draw()
}
function wsDispatch(){
 if(log.done)return logFeedback('Pedido despachado','¡Terminamos! Reclama la medalla en el Centro de Misiones.');
 if(!log.picked||!log.sealed||!log.label||log.cargo.length!==6)return logFeedback('Despacho bloqueado',nextLog());
 const p=wsPanel('Muelle de despacho · L-024','1. Pulsa Cargar pedido y espera la animación. 2. Cuando aparezca Pedido cargado, pulsa Confirmar despacho. 3. Observa la salida del vehículo y reclama tu medalla. El material en cuarentena queda separado.');
 const truck=wsNode('div','ws-truck-stage');truck.append(wsImg('truck'),wsImg('sealed'));p.append(truck);truck.classList.toggle('loaded',log.loaded);
 const load=wsButton(log.loaded?'Pedido cargado ✓':'Cargar pedido',()=>{if(log.loaded)return;truck.classList.add('loading');wsAnimate(p,950,()=>{log.loaded=true;PacoSound.foley('box');truck.classList.remove('loading');truck.classList.add('loaded');load.textContent='Pedido cargado ✓';load.disabled=true;send.disabled=false;saveGame();updateJournal();wsStatus(p,'Carga verificada. Autoriza el despacho.')})},'ws-primary');load.id='wsLoad';load.disabled=log.loaded;
 const send=wsButton('Confirmar despacho',()=>{if(!log.loaded||log.done)return;truck.classList.add('departing');wsAnimate(p,1400,()=>{log.done=true;finishMission('workshop');finishStory('workshop')})},'ws-primary');send.id='wsDispatch';send.disabled=!log.loaded;p.append(load,send)
}
function inLogistics(name){
 return name==='workshop'||name==='warehouse';
}
function crossStockDoor(z){
 const entering=scene==='workshop'&&z.id==='enter_stock';
 if(!entering&&(scene!=='warehouse'||z.id!=='leave_stock'))return;
 releaseMovement();
 transition={dest:entering?'warehouse':'workshop',enter:entering,stockDoor:true,
  elapsed:0,switched:false,phase:player.phase,push:0,shade:0,arrival:entering?[704,817]:[704,311]};
}
function workshopInteract(z){
 if(z.id==='enter_stock'||z.id==='leave_stock')return crossStockDoor(z);
 const id=z.id.slice(4);
 if(id==='pc')return logDialog('Terminal logística · L-024',log.done?'¡Pedido completo!':'Orden de seis conectores CI-24. '+nextLog(),[[log.started?'Consultar orden':'Aceptar orden',()=>{log.started=true;startMission('workshop');logFeedback('Orden activa',nextLog())}]]);
 if(id==='tools')return readerBench();
 if(!log.started)return logFeedback('Orden sin asignar','Habla con Camilo o consulta la terminal.');
 if(Object.hasOwn(workshopStock,id))return wsScan(id);
 if(id==='plan')return wsReconcile();if(id==='pick')return wsPack();if(id==='dispatch')return wsDispatch();
}
function drawWorkshopCargo(){if(!inLogistics(scene)||log.done||log.loaded||!log.cargo.length)return;const im=workshopArt[log.sealed?'sealed':'connector'];if(!im)return;const bob=player.moving&&!reducedMotion?Math.round(Math.sin(player.phase*Math.PI/5)*2):0,side=player.dir==='left'?-1:player.dir==='right'?1:0,x=player.x+side*13,y=player.y-(player.dir==='up'?39:34)+bob+motion.low*11+motion.beat*5,w=log.sealed?27:22;ctx.imageSmoothingEnabled=false;ctx.drawImage(im,Math.round(x-w/2),Math.round(y-w/2),w,w)}
// Warm reflected light on the floor, behind actors and foreground silhouettes.
function drawObjectiveLight(){
 if(PacoExplore.fishingActive||graphicsQuality==='eco'||!workshopBeaconEnabled||transition||dlg.open||pauseDialog.open)return;
 const d=activeGuideDestination();if(!d)return;
 const {x,y}=d,spread=d.npc?43:58;
 ctx.save();
 for(const o of depthRegions){
  if(o.maxX<x-spread||o.minX>x+spread||o.maxY<y-24||o.minY>y+24)continue;
  ctx.clip(o.inverse,'evenodd');
 }
 ctx.translate(x,y);ctx.scale(spread,24);ctx.globalCompositeOperation='screen';
 const pool=ctx.createRadialGradient(0,0,0,0,0,1);
 pool.addColorStop(0,'#ffec99aa');pool.addColorStop(.46,'#ffb22a68');pool.addColorStop(1,'#ff971800');
 ctx.fillStyle=pool;ctx.fillRect(-1,-1,2,2);ctx.restore();
}
function drawWorkshopMarkers(){
 if(PacoExplore.fishingActive||!workshopBeaconEnabled||debug||transition||dlg.open||pauseDialog.open)return;
 const dest=activeGuideDestination();if(!dest)return;
 const {x,y}=dest,phase=reducedMotion?0:performance.now()/1000;
 const path=missionRoute(dest),end=path?.at(-1);
 if(end&&!isBlocked(end.x,end.y)){
  ctx.save();pacoClipActor(ctx,depthRegions,end.y,{left:end.x-23,right:end.x+23,top:end.y-14,bottom:end.y+14},end.x);
  PacoKraft.anchor(ctx,end.x,end.y,'guide',phase*3);ctx.restore();
 }
 const top=y-(dest.npc?dest.height+23:dest.id==='log_tools'?121:38)-(reducedMotion?0:Math.sin(phase*2.8)*2);
 PacoKraft.badge(ctx,x,top,dest.kind==='travel'?'↓':currentObjective()?.index??'!');
}
function drawWorkshopDirection(scale){
 if(PacoExplore.fishingActive||!workshopBeaconEnabled||debug||transition||dlg.open||pauseDialog.open)return;
 const dest=activeGuideDestination();if(!dest)return;
 const pixelRatio=canvas.width/Math.max(1,canvas.clientWidth||canvas.width),x=scene==='campus'?dest.x*scale-Math.round(cameraX*scale):(dest.x-Math.round(cameraX))*scale,y=scene==='campus'?dest.y*scale-Math.round(cameraY*scale):(dest.y-Math.round(cameraY))*scale;
 const edgeX=44*pixelRatio,edgeY=70*pixelRatio;
 if(x>=edgeX&&x<=canvas.width-edgeX&&y>=edgeY&&y<=canvas.height-edgeY)return;
 // Screen-edge compass, not a straight-line walking path. Existing collision map remains authoritative.
 const cx=canvas.width/2,cy=canvas.height/2,dx=x-cx,dy=y-cy;
 const marginX=Math.min(65*pixelRatio,canvas.width*.18),marginY=Math.min(100*pixelRatio,canvas.height*.18);
 const f=Math.min((cx-marginX)/Math.max(.01,Math.abs(dx)),(cy-marginY)/Math.max(.01,Math.abs(dy))),px=cx+dx*f,py=cy+dy*f;
 const angle=Math.atan2(dy,dx),r=Math.max(16,Math.min(24,(canvas.width/pixelRatio)*.04));
 ctx.save();ctx.translate(px,py);ctx.scale(pixelRatio,pixelRatio);
 PacoKraft.draw(ctx,'badge','guide',0,0,r*2.15);
 PacoKraft.draw(ctx,'arrow','guide',0,-2,r*1.45,angle);
 ctx.restore()
}
const office=newOfficeLog();
function officeHud(){if(!scene.startsWith('office'))return;office.visited.add(Number(scene.slice(-1)));document.getElementById('logHud').hidden=true}
function officeDialog(title,body,opts=[]){logDialog(title,body,opts);officeHud()}
function travelLibraryFloor(z){
 if(transition||!ready||dlg.open)return;
 const up=scene==='library'&&z.id==='library_up';
 if(!up&&(scene!=='library2'||z.id!=='library_down'))return;
 const anchor=objectApproach(z);if(!anchor)return;
 const st=libraryGroundStair,from=[player.x,player.y];
 let entry,upperSteps,approachTime,climbTime;
 if(up){
  // Every point before the scripted tread path remains on the collision-free floor.
  if(!portalClearPath(...from,...st.approach)||!portalClearPath(...st.approach,...st.outside)||!portalClearPath(...st.outside,...st.base)){
   message.textContent='Acércate al descanso de la escalera por el pasillo derecho.';return;
  }
  entry=[from,st.approach,st.outside,st.base];approachTime=reducedMotion?.25:(100+Math.hypot(from[0]-st.approach[0],from[1]-st.approach[1]))/126;climbTime=reducedMotion?.25:3.65;
 }else{
  const landing=[1168,822],steps=libraryLanding[0];
  const safe=portalClearPath(...from,...landing)&&portalClearPath(...landing,...steps);
  entry=[from,safe?landing:[anchor.x,anchor.y]];upperSteps=safe?[landing,steps]:[[anchor.x,anchor.y],[anchor.x,anchor.y]];
  approachTime=reducedMotion?.15:Math.max(.25,Math.hypot(entry[1][0]-from[0],entry[1][1]-from[1])/115);climbTime=reducedMotion?.20:.72;
 }
 releaseMovement();transition={dest:up?'library2':'library',enter:up,vertical:true,libraryFloor:true,elapsed:0,switched:false,shade:0,entry,upperSteps,approachTime,climbTime};
 message.textContent=up?'Subiendo al archivo…':'Bajando a la sala musical…';
}
function upperLibraryInteract(z){
 PacoSound.foley('page',.75);animateLibraryStation(z.id);
 const seeking=errand('cat')===1;
 if(z.id==='library_archive')return logDialog('Catálogo del archivo',
  'Consulta una colección para orientar tu recorrido por la biblioteca.',[
   ['Música',()=>logDialog('Colección musical','La mesa de lectura guarda el índice de las partituras. El piano está en la sala del primer piso.',[['Abrir cuaderno musical',libraryNotebook]])],
   ['Registro de sala',()=>logDialog('Registro de sala',seeking
    ?'Alguien vio a Milo cruzar del archivo hacia el sillón del ala oeste. Desde el balcón se alcanza a oír su maullido.'
    :'El pasillo sur comunica las estanterías con el balcón, el rincón de lectura y la escalera.')],
   ['Ingeniería',()=>logDialog('Colección de ingeniería','En el ala este se conservan los manuales y los planos de la biblioteca. El pasillo junto a los faroles comunica las dos alas.')]
  ]);
 if(z.id==='library_reading')return logDialog('Mesa de lectura','Las partituras se interpretan en la planta baja. '+(seeking
  ?'Entre las páginas hay pelos claros. Busca el sillón del ala oeste.':'Consulta a la bibliotecaria para comenzar el reto musical.'),
  [['Consultar partituras',libraryNotebook]]);
 if(z.id==='library_nook')return logDialog('Rincón de lectura',seeking
  ?'Hay huellas junto al sillón. Busca a Milo cerca de la alfombra.'
  :errand('cat')>=2?'El rincón vuelve a estar tranquilo.':'La lámpara ilumina la mesa junto al sillón.');
 if(z.id==='library_balcony')return logDialog('Balcón de la biblioteca',seeking
  ?'Se oye un maullido a la izquierda, del lado del sillón. Sigue el pasillo hacia el oeste.'
  :'Desde la barandilla se ve el salón del primer piso. El pasillo hacia el este lleva a la escalera.');
}
function officeInteract(z){let n=Number(scene.slice(-1)),id=z.id;if(id==='office_elevator'||id==='office_stairs'){let options=[];for(let f=1;f<=3;f++){if(f===n||id==='office_stairs'&&Math.abs(f-n)!==1)continue;options.push(['Piso '+f+' · '+['','Atención y soporte','Gestión y procesos','Dirección y estrategia'][f],()=>travelFloor(f,id)])}return officeDialog(id==='office_elevator'?'Ascensor EI':'Escaleras', 'Estás en el piso '+n+'. Selecciona tu destino.',options)}
 if(id==='office_reception'&&scene==='office1')return docSelect();
 if(id==='office_procurement'&&(!office.process||log.started&&!log.done&&!log.found.has('olga')&&!office.started))return buyingStory();
 if(!office.process)return logDialog('Documentación de procesos','Inicia la misión en Recepción del piso 1. Puedes elegir cualquiera de los procesos disponibles.',[['Ver expediente',docHelp]]);
 return docStation(id)
}

function showMission(z){resetWorkshopUI();resetPianoUI();setDialogStyle(z.id==='piano'?'Piano de la biblioteca':'Exploración');scoreReveal=null;dlg.classList.remove('score-acquired');document.getElementById("npcPortrait").hidden=true;document.getElementById('logOptions').replaceChildren();releaseMovement();document.getElementById('missionTitle').textContent=z.id==='piano'?'Piano de la biblioteca':z.id==='libros'?'Mesa de libros':'Recepción';document.getElementById('missionBody').textContent=z.id==='piano'?'Prueba las teclas. Este es el punto de interacción reservado para la misión musical.':z.id==='libros'?'Has encontrado la mesa de libros. Aquí se integrará la misión de lectura.':'Bienvenido a la biblioteca. Explora el piano y la mesa de libros.';let pk=document.getElementById('pianoKeys');pk.hidden=z.id!=='piano';pk.style.display=z.id==='piano'?'flex':'none';if(!dlg.open)dlg.showModal();}
for(let [i,n] of ['Do₄','Re₄','Mi₄','Fa₄','Sol₄','La₄','Si₄','Do₅','Re₅','Mi₅','Fa₅'].entries()){let b=document.createElement('button');const pitch=document.createElement('span'),octave=document.createElement('small');pitch.textContent=n.replace(/[₄₅]/g,'');octave.textContent=i<7?'4':'5';b.append(pitch,octave);b.setAttribute('aria-label','Tocar '+n);b.onclick=()=>playConcertKey(i);document.getElementById('pianoKeys').append(b)}document.getElementById('closeMission').onclick=()=>dlg.close();dlg.addEventListener('close',()=>{if(!dlg.open){resetWorkshopUI();resetPianoUI();scoreReveal=null;dlg.classList.remove('score-acquired')}dlg.querySelectorAll('.story-film').forEach(n=>n.remove());releaseMovement();if(!pauseDialog.open)canvas.focus();saveGame()});
function interact(){if(PacoExplore.fishingActive){PacoExplore.fishingAction();return;}if(!ready||transition||assistedMove||dlg.open||pauseDialog.open||hammerBusy())return;if(PacoTools.activateSelected())return;if(PacoClick.mode==='click'){message.textContent='Pulsa el objetivo y espera a que PACO llegue a su posición.';return;}PacoClick.cancel();interactTarget(zone())}
function interactTarget(z){if(!ready||transition||assistedMove||dlg.open||pauseDialog.open||hammerBusy()||PacoExplore.fishingActive)return;stopPose();if(z?.explore)return PacoExplore.inspect(z.id);if(z?.npc)return npcSpeak(z.npc);if(z&&['library_up','library_down'].includes(z.id))return travelLibraryFloor(z);if(z&&scene==='library2')return upperLibraryInteract(z);if(z&&scene==='campus'&&z.id==='biblioteca')beginTransition('library');else if(z&&scene==='campus'&&z.id==='taller')beginTransition('workshop');else if(z&&scene==='campus'&&z.id==='centro')beginTransition('hub');else if(z&&scene==='campus'&&z.id==='npc')hubNpc();else if(z&&scene==='campus'&&z.id==='oficinas')beginTransition('office1');else if(z&&scene!=='campus'&&z.id==='salida')beginTransition('campus');else if(z&&scene==='hub')hubInteract(z);else if(z&&scene==='library')libraryChallenge(z);else if(z&&inLogistics(scene))workshopInteract(z);else if(z&&scene.startsWith('office'))officeInteract(z);else message.textContent=z?'Interacción detectada: '+z.label+' · punto preparado, sin misión aún.':'Acércate a una zona interactiva.';}

function reset(){if(transition||!ready)return;PacoCinema.reset();if(dlg.open)dlg.close();changeScene('campus');setPlayer(campusMap.spawn.x,campusMap.spawn.y,campusMap.spawn.direction);releaseMovement();blocked=false;message.textContent='';}
document.getElementById('officeTest').onclick=()=>{if(PACO_TEST_MODE)return testJump('office');if(!ready||transition||dlg.open)return;run.practice=true;saveGame();canvas.focus();changeScene('campus');setPlayer(1127,327,'up');beginTransition('office1')};document.getElementById('workshopTest').onclick=()=>{if(PACO_TEST_MODE)return testJump('workshop');if(!ready||transition||dlg.open)return;run.practice=true;saveGame();canvas.focus();changeScene('campus');setPlayer(320,334,'up');beginTransition('workshop')};
document.getElementById('libraryTest').onclick=()=>{if(PACO_TEST_MODE)return testJump('library');if(!ready||transition||dlg.open)return;run.practice=true;saveGame();canvas.focus();changeScene('campus');setPlayer(253,855,'up');beginTransition('library')};
function toggle(){if(!pacoQA)return;debug=!debug;document.getElementById('debug').setAttribute('aria-pressed',String(debug))}
let graphicsQuality='auto';
function resizeWorld(){const stage=document.getElementById('stage');const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;const [cw,ch]=(scene==='campus'||hasSceneLighting(scene))?PacoLighting.targetSize(w,h,window.devicePixelRatio||1,graphicsQuality,navigator.hardwareConcurrency||8):standardCanvasSize(w,h);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;cameraX=cameraY=null;pauseRedraw=true;}}
function standardCanvasSize(w,h){const desktop=w>=900&&h>=480,dpr=window.devicePixelRatio||1;const requested=graphicsQuality==='eco'?1:graphicsQuality==='hd'?Math.max(dpr,1920/Math.max(w,h),1080/Math.min(w,h)):desktop?Math.max(dpr,Math.min(1.6,1920/Math.max(w,h))):Math.min(dpr,1.7);const density=Math.min(requested,2,2560/Math.max(w,h),1440/Math.min(w,h));return [Math.max(1,Math.round(w*density)),Math.max(1,Math.round(h*density))];}
new ResizeObserver(resizeWorld).observe(document.getElementById('stage'));
const avatarUI=Object.fromEntries(['avatarPanel','avatarView','avatarName','avatarTag','avatarAngle','avatarSex','avatarSuit','avatarPants','avatarBoots','avatarPose','avatarTab','turnLeft','turnRight','applyAvatar','runPad','bendPad','dancePad'].map(id=>[id,document.getElementById(id)]));
let celebration=null;
const motion={danceTime:0,autoLeft:0,dance:false,bend:false,run:false,low:0,beat:0,lean:0,visualTime:0};
const sprinting=()=>!motion.bend&&PacoExplore.canRun()&&(keys.has('sprint')||motion.run);
function syncPad(){
 for(const [id,key] of [['runPad','run'],['bendPad','bend'],['dancePad','dance']])avatarUI[id].setAttribute('aria-pressed',String(motion[key]));
}
function stopPose(){
 Object.assign(motion,{autoLeft:0,dance:false,bend:false,run:false,beat:0,low:0,lean:0});
 syncPad();
}
function pose(key){
 if(PacoExplore.fishingActive||!ready||pauseDialog.open||dlg.open||transition||assistedMove||hammerBusy())return;
 if(key==='run'&&!PacoExplore.canRun()){PacoExplore.runHint();return}
 PacoClick.cancel();celebration=null;motion.autoLeft=motion.danceTime=0;
 const enabled=!motion[key];
 if(key==='dance'&&enabled){
  // End the current stride. Only a new directional press cancels the dance.
  keys.clear();heldPhysicalKeys.clear();touches.clear();player.moving=false;
 }
 motion.bend=motion.dance=motion.run=false;
 motion[key]=enabled;
 syncPad();canvas.focus({preventScroll:true});
}
function advancePose(dt,walking){
 if(transition||dlg.open||hammerBusy()||assistedMove){
  if(motion.dance||motion.bend||motion.run||motion.beat||motion.low)stopPose();
  return;
 }
 if(celebration && !document.hidden){
  if(celebration===run&&!walking&&!motion.bend&&!motion.run){
   motion.dance=true;motion.danceTime=0;motion.autoLeft=3.2;syncPad();
  }
  celebration=null;
 }
 if(motion.dance){
  motion.danceTime+=dt;
  if(walking||(motion.autoLeft>0&&(motion.autoLeft-=dt)<=0)){
   motion.dance=false;motion.autoLeft=0;syncPad();
  }
 }
 const ease=reducedMotion?1:1-Math.exp(-15*dt);
 motion.low+=(Number(motion.bend)-motion.low)*ease;
 motion.beat+=(Number(motion.dance)-motion.beat)*ease;
}
function advanceCharacterVisual(dt){
 if(reducedMotion||transition||dlg.open||pauseDialog.open){motion.lean=0;return;}
 motion.visualTime+=dt;
 const target=player.moving?(sprinting()?1:.22):0;
 motion.lean+=(target-motion.lean)*(1-Math.exp(-12*dt));
}
function paintPlayer(c){
 const action=player.moving?(sprinting()&&!transition?'run':'walk'):motion.dance?'dance':'idle';
 c.save();c.translate(player.x,player.y-(transition?.liftHeight||0));
 PacoApprovedPlayer.draw(c,run.playerVariant,player.dir,action,player.phase/10,motion.danceTime,motion.low,reducedMotion&&motion.autoLeft>0?0:motion.beat,PacoApprovedPlayer.height(map.player.height),{lean:motion.lean,idle:!reducedMotion&&!transition&&!dlg.open&&!pauseDialog.open&&!player.moving&&!motion.dance,time:motion.visualTime});
 c.restore();
}
let angle=0;
const directions=['down','right','up','left'];
const roster=document.getElementById('avatarRoster');
let avatarModel=0;
const approvedVariant=document.getElementById('approvedVariant');
PacoApprovedPlayer.names.forEach((name,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=String(i+1).padStart(2,'0')+' · '+name;approvedVariant.append(option)});
function wardrobe(){
 return PacoAvatar.clean({sex:avatarUI.avatarSex.value,model:avatarModel,suit:avatarUI.avatarSuit.value,
  pants:avatarUI.avatarPants.value,boots:avatarUI.avatarBoots.value});
}
function choosePlayer(sex,index,keepName=false){
 const ui=avatarUI;
 const autoName=Object.values(PacoAvatar.people).flat().some(v=>v.name===ui.avatarName.value);
 ui.avatarSex.value=sex;avatarModel=index;
 if(!keepName&&(autoName||!ui.avatarName.value.trim()))ui.avatarName.value=PacoAvatar.people[sex][index].name;
 for(const el of roster.children)el.setAttribute('aria-pressed',String(el.dataset.sex===sex&&Number(el.dataset.index)===index));
}
function buildRoster(){
 if(roster.children.length)return;
 for(const sex of ['man','woman'])PacoAvatar.people[sex].forEach((person,i)=>{
  const button=document.createElement('button'),portrait=document.createElement('canvas');
  button.type='button';button.dataset.sex=sex;button.dataset.index=i;
  portrait.width=224;portrait.height=228;portrait.setAttribute('aria-hidden','true');
  const c=portrait.getContext('2d');c.translate(112,447);
  PacoAvatar.draw(c,PacoAvatar.clean({sex,model:i}),'down','idle',0,0,0,true);
  button.append(portrait,person.name);button.onclick=()=>choosePlayer(sex,i);
  roster.append(button);
 });
}
avatarUI.avatarSex.onchange=()=>choosePlayer(avatarUI.avatarSex.value,avatarModel);
function showAvatar(){
 pauseTab(false);
 document.getElementById('missionPanel').hidden=true;
 document.getElementById('journalTab').setAttribute('aria-pressed','false');
 document.getElementById('pauseTitle').textContent='Mi personaje';
 avatarUI.avatarTab.setAttribute('aria-pressed','true');
 avatarUI.avatarPanel.hidden=false;
 buildRoster();
 approvedVariant.value=String(PacoApprovedPlayer.clean(run.playerVariant));
 avatarUI.avatarName.value=run.name;choosePlayer(run.avatar.sex,run.avatar.model,true);
 avatarUI.avatarPants.value=run.avatar.pants;avatarUI.avatarBoots.value=run.avatar.boots;
 avatarUI.avatarSuit.value=run.avatar.suit;avatarUI.avatarPose.value='idle';angle=0;
 avatarUI.avatarPanel.parentElement.scrollTop=0;
 previewAvatar(performance.now());
}
function previewAvatar(t){
 const ui=avatarUI,c=ui.avatarView.getContext('2d'),time=reducedMotion?0:t/1000;
 const action=ui.avatarPose.value;
 const name=PacoAvatar.validName(ui.avatarName.value);
 if(ui.avatarTag.textContent!==name)ui.avatarTag.textContent=name;
 const label=['Frente','Derecha','Espalda','Izquierda'][angle];
 if(ui.avatarAngle.textContent!==label)ui.avatarAngle.textContent=label;
 c.clearRect(0,0,460,520);
 c.save();c.translate(230,470);
 for(const [y,w,h,col] of [[12,168,32,'#091e2d'],[3,168,32,'#b48b4f'],[-2,167,32,'#f5dd95'],[-4,162,30,'#254c53'],[-3,134,23,'#396669'],[0,85,15,'#112e39']]){
  c.beginPath();c.ellipse(0,y,w,h,0,0,Math.PI*2);c.fillStyle=col;c.fill();
 }
 c.imageSmoothingEnabled=false;
 PacoApprovedPlayer.draw(c,Number(approvedVariant.value),directions[angle],action,(time*(action==='run'?1.42:1)*1.5)%1,time,action==='crouch'?1:0,action==='dance'&&!reducedMotion?1:0,420,{lean:reducedMotion?0:action==='run'?1:action==='walk'?.22:0,idle:!reducedMotion&&action==='idle',time});
 c.restore();
}
avatarUI.turnLeft.onclick=()=>{angle=(angle+3)%4};
avatarUI.turnRight.onclick=()=>{angle=(angle+1)%4};
avatarUI.avatarTab.onclick=showAvatar;
avatarUI.applyAvatar.onclick=()=>{
 run.name=PacoAvatar.validName(avatarUI.avatarName.value);
 run.avatar=wardrobe();
 run.playerVariant=PacoApprovedPlayer.clean(Number(approvedVariant.value));
 saveGame();pauseDialog.close();
};
avatarUI.runPad.onclick=()=>pose('run');
avatarUI.bendPad.onclick=()=>pose('bend');
avatarUI.dancePad.onclick=()=>pose('dance');
const campusSky=document.getElementById('campusSky'),campusSeason=document.getElementById('campusSeason');
document.getElementById('pacoReplayOpening').onclick=()=>{if(!ready||transition||dlg.open)return;if(pauseDialog.open)pauseDialog.close();introStory()};
// Scenery has a separate clock from camera motion and cinematic effects.
const campusMotion=document.getElementById('campusMotion');
campusMotion.onchange=()=>{pauseRedraw=true;saveGame()};
let campusTime=0;
let campusFrame=null;
function render(){const renderStart=performance.now();activeZone=transition?null:zone();ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#111f2a';ctx.fillRect(0,0,canvas.width,canvas.height);const worldH=map.viewHeight||H;const scaleX=canvas.width/W,scaleY=canvas.height/worldH;const crossing=transition?.stockDoor?transition:null;
const ride=transition?.officeRide?transition:null;
const push=crossing?.push||ride?.push||0;
const fishFocus=PacoExplore.cameraFocus(),normalScale=(zoom===1?Math.min(scaleX,scaleY):Math.max(scaleX,scaleY)*zoom)*(1+push*(zoom===1?1.05:.42));fishingCameraMix+=(Number(!!fishFocus)-fishingCameraMix)*(reducedMotion||cameraX===null?1:1-Math.exp(-8*renderDt));if(fishingCameraMix<.001)fishingCameraMix=0;const fishingScale=Math.min(canvas.width/(fishFocus?.width||340),canvas.height/(fishFocus?.height||270));const scale=normalScale+(fishingScale-normalScale)*fishingCameraMix;const vw=canvas.width/scale,vh=canvas.height/scale;const bound=(value,size,visible)=>visible>=size?(size-visible)/2:Math.max(0,Math.min(size-visible,value));const focusX=fishFocus?.x??(player.x+((ride?.cx??704)-player.x)*push),focusY=fishFocus?.y??(player.y+((ride?.cy??(scene==='warehouse'?878:191))-player.y)*push);
const cx=bound(focusX-vw/2,W,vw),cy=bound(focusY-vh/2,worldH,vh);const ease=reducedMotion||(transition&&!transition.libraryFloor)||cameraX===null?1:1-Math.exp(-(transition?.libraryFloor?7:12)*renderDt);cameraX=bound((cameraX??cx)+(cx-(cameraX??cx))*ease,W,vw);cameraY=bound((cameraY??cy)+(cy-(cameraY??cy))*ease,worldH,vh);ctx.scale(scale,scale);if(scene==='campus'||transition?.libraryFloor)ctx.translate(-Math.round(cameraX*scale)/scale,-Math.round(cameraY*scale)/scale);else ctx.translate(-Math.round(cameraX),-Math.round(cameraY));PacoClick.capture(ctx.getTransform());ctx.save();ctx.beginPath();ctx.rect(0,0,W,worldH);ctx.clip();const lightTime=reducedMotion?0:performance.now()/1000;
const still=campusMotion.value==='off';
const campusDt=scene!=='campus'||still||pauseDialog.open?0:renderDt*(campusMotion.value==='slow' ? .45 : 1);
campusTime+=campusDt;
campusFrame=scene==='campus'&&!debug?CampusWeather.frame(scenes.campus,christmasLit(),campusDt,campusSky.value,campusSeason.value,depthRegions,reducedMotion||still):null;
const plate=campusFrame?.art||(!debug&&worldLighting?worldLighting.plate(graphicsQuality):background);
ctx.imageSmoothingEnabled=!worldLighting&&!campusFrame;
PacoDetail.paint(ctx,plate,scene,graphicsQuality,W,H,Math.round(cameraX),Math.round(cameraY),vw,vh,scale);
// Crossfade immutable plates without invalidating the HD detail cache every frame.
if(campusFrame?.previous&&campusFrame.mix<1){ctx.save();ctx.globalAlpha=1-campusFrame.mix;ctx.imageSmoothingEnabled=true;ctx.drawImage(campusFrame.previous.art,0,0,W,H);ctx.restore()}
const envView={x:cameraX,y:cameraY,w:vw,h:vh},envLight=(x,y)=>PacoLighting.sampleLight(worldLighting,campusFrame,x,y),envQuality=PacoEnvironment.effectQuality(graphicsQuality);
if(campusFrame){
 const impact=hammerEffect?Math.max(0,performance.now()-hammerEffect.at-440):0;
 const shake=impact>0?Math.sin(impact*.043)*8*Math.exp(-impact/245):0;
 CampusWeather.ground(ctx,campusTime,envQuality==='eco',still,campusFrame,shake,PacoEnvironment.impulse(),envView);PacoExplore.drawFishingFish(ctx);
}
if(!debug&&!transition&&!PacoExplore.fishingActive)PacoEnvironment.drawTracks(ctx,envView,depthRegions,envLight,envQuality,reducedMotion||scene==='campus'&&still);
PacoClick.mini(plate);PacoTools.update();drawReader();
if(transition?.libraryFloor)libraryStepLight(ctx);
if(doorOpen>0){let workshopGate=(transition&&(transition.g===gates.workshop));let officeGate=transition&&transition.g===gates.office1;let hubGate=transition&&transition.g===gates.hub;let r=scene==='hub'?{x:626,y:879,w:157,h:113}:hubGate?{x:669,y:508,w:73,h:60}:scene==='office1'?{x:605,y:811,w:127,h:116}:officeGate?{x:1106,y:237,w:63,h:51}:scene==='workshop'?{x:629,y:898,w:150,h:101}:scene==='library'?{x:644,y:871,w:119,h:78}:workshopGate?{x:250,y:202,w:141,h:91}:{x:229,y:767,w:47,h:48};let {x,y,w,h}=r;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.fillStyle='#182536';ctx.fillRect(x,y,w,h);let sw=plate.width/W,sh=plate.height/H,shift=w*.44*doorOpen;ctx.drawImage(plate,x*sw,y*sh,w/2*sw,h*sh,x-shift,y,w/2,h);ctx.drawImage(plate,(x+w/2)*sw,y*sh,w/2*sw,h*sh,x+w/2+shift,y,w/2,h);ctx.restore()}if(scene==='hub')drawHub();if(!debug){PacoLighting.underActors(ctx,worldLighting,graphicsQuality,lightTime,player);drawObjectiveLight();drawMissionRoute();PacoClick.paint(ctx);if(scene!=='hub'&&!inLogistics(scene)&&christmasLit())PacoLighting.snowOutside(ctx,worldLighting,graphicsQuality,lightTime);}storyWorld();if(worldLighting)drawInteractionFocus();const foregroundActors=sceneRenderables();for(const actor of foregroundActors)if(actor.depth<=player.y)actor.draw();ctx.imageSmoothingEnabled=false;
// Sprite anchors remain fixed to the same helmet coordinate and a common foot baseline.
let dh=PacoApprovedPlayer.height(map.player.height),dw=dh*272/330;let bx=player.x-dw/2,by=player.y-dh+2;
if(crossing)stockDoorLight(push);
if(ride?.lift&&!reducedMotion)drawLift(ride,false);
ctx.save();
 if(crossing)stockDoorActor(crossing);
 if(ride&&!reducedMotion)poseOfficeRide(ride);
 if(worldLighting||campusFrame){
  // Projected shadows can reach beyond the sprite, especially behind low rails.
  pacoClipActor(ctx,depthRegions,player.y,{left:player.x-Math.max(38,dw/2),right:player.x+Math.max(38,dw/2),top:by,bottom:player.y+40},player.x);
 }else pacoClipActor(ctx,depthRegions,player.y,{left:Math.min(bx,player.x-15),right:Math.max(bx+dw,player.x+15),top:by,bottom:Math.max(by+dh,player.y+6)},player.x);renderContactShadow(player.x,player.y,17,6,paintPlayer);
 if(debug||transition)paintPlayer(ctx);else PacoLighting.paintActor(ctx,worldLighting,campusFrame,player.x,player.y,graphicsQuality,paintPlayer);
 drawWorkshopCargo();
// The foreground clips only the current actor and shadow, preserving other actors and animated objects.
ctx.restore();
if(ride?.lift&&!reducedMotion)drawLift(ride,true);
for(const actor of foregroundActors)if(actor.depth>player.y)actor.draw();if(!debug&&!transition&&!PacoExplore.fishingActive)PacoEnvironment.drawMotes(ctx,envView,depthRegions,envLight,envQuality,reducedMotion||scene==='campus'&&still);if(!debug){PacoLighting.heritageAir(ctx,worldLighting,graphicsQuality,lightTime,player,reducedMotion);PacoLighting.air(ctx,worldLighting,envQuality,lightTime,cameraX,cameraY,reducedMotion);}if(!ride)drawNPCMarkers();drawLibraryMarkers();drawWorkshopMarkers();if(!worldLighting)drawInteractionFocus();if(!debug&&!transition&&scene==='library'){const [x,y]=libraryGroundStair.base;if(Math.hypot(player.x-x,player.y-y)<130){ctx.save();ctx.globalAlpha=.68+.20*Math.sin(lightTime*2);ctx.fillStyle='#ffe7a2';ctx.beginPath();ctx.moveTo(x,y-6);ctx.lineTo(x+3,y-1);ctx.lineTo(x,y+4);ctx.lineTo(x-3,y-1);ctx.closePath();ctx.fill();ctx.restore()}}if(scene.startsWith('office')&&!docGuideActive()&&!workshopGuideActive()&&!debug&&!transition){for(const z of map.interactions){let x=z.x+z.w/2,y=z.y+z.h/2;let distance=Math.hypot(player.x-x,player.y-y);if(distance>220)continue;ctx.save();ctx.globalAlpha=distance<65?1:.65;ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle='#ffce42';ctx.strokeStyle='#182338';ctx.lineWidth=2/zoom;ctx.fillRect(-5,-5,10,10);ctx.strokeRect(-5,-5,10,10);ctx.restore()}}if(debug){for(let o of map.collisions){poly(o.points);ctx.fillStyle='#ee353950';ctx.fill();ctx.strokeStyle='#ff3d43';ctx.lineWidth=1.5/zoom;ctx.stroke()}for(let z of map.interactions){ctx.fillStyle=z.id==='npc'?'#f7ce4a66':'#2299ff55';ctx.strokeStyle=z.id==='npc'?'#ffdd42':'#2b9dff';ctx.lineWidth=2/zoom;ctx.fillRect(z.x,z.y,z.w,z.h);ctx.strokeRect(z.x,z.y,z.w,z.h)}ctx.fillStyle='#35ef79';ctx.beginPath();ctx.arc(map.spawn.x,map.spawn.y,6,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(player.x,player.y,P.radius,0,Math.PI*2);ctx.strokeStyle=blocked?'#ff3333':'#00ffbf';ctx.lineWidth=2/zoom;ctx.stroke()}
drawAppleQuestEffects();PacoExplore.drawFishing(ctx);drawScoreReveal();
if(campusFrame)CampusWeather.air(ctx,campusTime,envQuality==='eco',still,campusFrame);
ctx.restore();ctx.setTransform(1,0,0,1,0,0);if(!worldLighting)drawPremiumVignette();drawFinalAtmosphere();drawWorkshopDirection(scale);
 if(ride)PacoLighting.dissolve(ctx,canvas.width,canvas.height,ride.shade,reducedMotion);
 if(crossing)PacoLighting.dissolve(ctx,canvas.width,canvas.height,crossing.shade,reducedMotion);
 if(transition?.libraryFloor){
  PacoLighting.dissolve(ctx,canvas.width,canvas.height,transition.shade||0,reducedMotion);
 }
 updateFrameUI(Math.floor(player.phase));if(!pauseDialog.open&&!document.hidden)PacoEnvironment.measure(renderInterval,performance.now()-renderStart,graphicsQuality);}

const journalDefinitions=[
 {id:'library',title:'Biblioteca',art:'library-ground-hd.webp',short:'Las notas de la Navidad'},
 {id:'workshop',title:'Taller logístico',art:'workshop-ei.webp',short:'El pedido detenido'},
 {id:'office',title:'Oficinas',art:'office-1.webp',short:'Automatizar y documentar'}
];
let journalSignature='';
function journalNode(tag,cls,value){const el=document.createElement(tag);if(cls)el.className=cls;if(value!==undefined)el.textContent=value;return el}
function journalObjective(){
 const task=(title,clue,steps=[])=>({title,clue,steps});
 const goal=missionObjective();
 if(goal?.music||scene.startsWith('library'))return task('Las notas de la Navidad',run.missions.library.end!==null?'La Navidad llegó. Reclama tu medalla.':libraryClue(),[['Hablar con la bibliotecaria',run.library.guide],['Mover libros y recoger partitura',propState(libraryProps[0])===2],['Correr banquito y recoger partitura',propState(libraryProps[1])===2],['Noche de paz · luces',run.library.song>=1],...(run.library.song>=1?[['Guía · encontrar y devolver a Milo',errand('cat')===3],['Bibliotecaria · conseguir una manzana',errand('apple')===3],...(errand('apple')>0?[['Pedir mazo a Camilo · taller',appleStage()>=1],['Golpear manzano',appleStage()>=2],['Recoger fruta caída',errand('apple')>=2]]:[]),['Cantante desbloqueado en biblioteca',carolerUnlocked()],['Recoger tercera partitura',propState(libraryProps[2])===2],['Jingle Bells · nieve',run.library.music]]:[])]);
 if(inLogistics(scene)||goal&&!goal.phase&&!goal.music)return task('El pedido detenido · L-024',nextLog(),[['Camilo · registrar orden',log.found.has('camilo')],['Herramientas · recoger lector',log.scanner],['Diana · ventas',log.found.has('diana')],['Olga · compras',log.found.has('olga')],['Escanear recepción y A-01 / A-02',['recepcion','a01','a02'].every(k=>log.found.has(k))],['Identificar material B-02',log.found.has('b02')],['Conciliar existencias',log.reconciled],['Recoger unidades · '+log.cargo.length+'/6',log.cargo.length===6],['Empacar · '+log.packed.length+'/6',log.picked],['Sellar e imprimir etiqueta',log.sealed&&log.label],['Cargar vehículo',log.loaded],['Autorizar despacho',log.done]]);
 if(scene.startsWith('office')||goal?.phase){
 const current=docStep();return task(docProcess()?.name||'Documenta el proceso',current?.action||'Documento aprobado. Reclama tu medalla.',docSteps().map(s=>[s.title,s.done]));
 }
 const claimed=journalDefinitions.filter(d=>run.missions[d.id].claimed).length;
 if(completeCount()===3)return task(run.grandClaimed?'¡Campus conquistado!':'Gran premio de excelencia',run.grandClaimed?'Tu trofeo ya está registrado. Consulta tu marca en el Centro de Misiones.':'Ve al Centro de Misiones, reclama las medallas pendientes y el trofeo central.',[['Completar las tres misiones',true],['Reclamar las tres medallas',claimed===3],['Reclamar trofeo',run.grandClaimed]]);
 if(scene==='hub')return task('Centro de Misiones','Consulta a la coordinadora, explora las zonas pendientes o reclama las medallas disponibles.',journalDefinitions.map(d=>['Completar '+d.title,run.missions[d.id].end!==null]));
 const next=journalDefinitions.find(d=>run.missions[d.id].end===null);
 return task('Explora el Campus EI','Siguiente sugerencia: entra en '+next.title+' y busca su punto de inicio. Puedes completar los retos en cualquier orden.',journalDefinitions.map(d=>['Completar '+d.title,run.missions[d.id].end!==null]));
}
function setDialogStyle(title){const k=document.getElementById('dialogKicker'),reward=/^(¡|Premio obtenido|Trofeo de excelencia)/.test(title),character=/ · /.test(title)&&!reward;dlg.dataset.kind=reward?'reward':character?'character':'story';k.lastChild.textContent=reward?' LOGRO DE AVENTURA':character?' ENCUENTRO · CAMPUS EI':' CRÓNICAS DEL CAMPUS'}
function updateInventory(){const bag=document.getElementById('journalInventory'),items=[{label:'Lector',src:(readerSprite.url??=readerSprite().toDataURL()),owned:log.scanner,state:log.scanner?'En mochila':'Herramientas'},...libraryProps.map((p,i)=>({label:'Partitura '+['I','II','III'][i],src:'score-v19.png',owned:propState(p)===2,state:propState(p)===2?'En mochila':'Por descubrir'})),{label:'Mazo',src:'quest-hammer.svg',owned:appleStage()>=1,state:appleStage()>=2?'Utilizado':appleStage()>=1?'En mochila':'Por descubrir'},{label:'Manzana',src:'quest-apple.svg',owned:errand('apple')>=2,state:errand('apple')===3?'Entregada':errand('apple')===2?'En mochila':'Por descubrir'}];const sig=JSON.stringify(items);if(bag.dataset.content===sig)return;bag.dataset.content=sig;textIf(document.getElementById('inventoryCount'),items.filter(x=>x.owned).length+'/'+items.length);bag.replaceChildren(...items.map(item=>{const el=journalNode('div','inventory-item '+(item.owned?'owned':'locked')),im=journalNode('img');im.src=item.src.startsWith('data:')?item.src:'assets/'+item.src;im.alt='';el.setAttribute('aria-label',item.label+': '+item.state);el.append(im,journalNode('strong','',item.label),journalNode('small','',item.state));return el}));}
function updateJournal(){
 updateInventory();PacoExplore.updateJournal();
 const runControl=document.getElementById('runPad');textIf(runControl,PacoExplore.canRun()?'Correr':'Aprender a correr');runControl.title=PacoExplore.canRun()?'Activa o desactiva la carrera':'Busca al instructor del sendero del taller';
 const objective=journalObjective(),count=completeCount(),claimed=journalDefinitions.filter(d=>run.missions[d.id].claimed).length+Number(run.grandClaimed);
 textIf(document.getElementById('journalTime'),run.name+' · '+timeText(campaignTime())+' · Tiempo de partida');
 textIf(document.getElementById('journalSummary'),count+' de 3 misiones completadas');
 document.querySelector('.journal-progress').setAttribute('aria-valuenow',String(count));
 document.getElementById('journalFill').style.width=(count/3*100)+'%';
 textIf(document.getElementById('journalPrizeCount'),claimed+'/4');
 const states=journalDefinitions.map(d=>{const m=run.missions[d.id];return [d.id,m.end!==null?'done':m.start!==null?'active':'pending',m.claimed]});
 const sig=JSON.stringify([states,objective,run.grandClaimed]);if(sig===journalSignature)return;journalSignature=sig;
 const missions=document.getElementById('journalMissions');missions.replaceChildren();
 for(const d of journalDefinitions){const m=run.missions[d.id],state=m.end!==null?'done':m.start!==null?'active':'pending';const item=journalNode('div','journal-mission is-'+state);const im=journalNode('img');im.src='assets/'+d.art;im.alt='';const copy=journalNode('div');copy.append(journalNode('strong','',d.title),journalNode('small','',state==='done'?'Completada ✓':state==='active'?'En curso · '+d.short:'Pendiente · '+d.short));item.append(im,copy);missions.append(item)}
 textIf(document.getElementById('journalObjective'),objective.title);textIf(document.getElementById('journalClue'),objective.clue);
 const steps=document.getElementById('journalSteps');const next=objective.steps.findIndex(([,done])=>!done);steps.replaceChildren(...objective.steps.map(([label,done],i)=>journalNode('li',done?'done':i===next?'current':'',label)));
 const prizes=document.getElementById('journalPrizes');prizes.replaceChildren();
 for(const [id,label,available,obtained] of [...journalDefinitions.map(d=>[d.id,d.title,run.missions[d.id].end!==null,run.missions[d.id].claimed]),['grand','Trofeo',count===3,run.grandClaimed]]){const p=journalNode('div','journal-prize '+(obtained?'claimed':available?'available':'locked'));p.setAttribute('aria-label',label+': '+(obtained?'reclamado':available?'disponible':'bloqueado'));const emblem=journalNode('img');emblem.src=awardSource(id);emblem.alt='';p.append(emblem,journalNode('strong','',id==='grand'?'Trofeo':id==='library'?'Música':id==='workshop'?'Logística':'Gestión'),journalNode('span','',obtained?'Obtenido':available?'Reclamar':'Bloqueado'));prizes.append(p)}
}


const pauseDialog=document.getElementById('pauseDialog');
let pauseRedraw=false;
function pauseTab(settings){
 avatarUI.avatarPanel.hidden=true;avatarUI.avatarTab.setAttribute('aria-pressed','false');
 document.getElementById('missionPanel').hidden=settings;
 document.getElementById('settingsPanel').hidden=!settings;
 document.getElementById('journalTab').setAttribute('aria-pressed',String(!settings));
 document.getElementById('settingsTab').setAttribute('aria-pressed',String(settings));
 document.getElementById('pauseTitle').textContent=settings?'Configuración':'Partida en pausa';
}
function openPause(settings=false){
 PacoExplore.cancelFishing();
 if(!ready||transition||dlg.open)return;
 PacoTools.clear();releaseMovement();player.moving=false;player.phase=0;
 pauseTab(settings);updateJournal();saveGame();hint.style.display='none';
 if(!pauseDialog.open)pauseDialog.showModal();
 pauseRedraw=true;
}
document.getElementById('pauseButton').onclick=()=>openPause(false);
document.getElementById('settingsButton').onclick=()=>openPause(true);
PacoTools.init();PacoClick.init();
document.getElementById('journalTab').onclick=()=>pauseTab(false);
document.getElementById('settingsTab').onclick=()=>pauseTab(true);
document.getElementById('resumeButton').onclick=()=>pauseDialog.close();
pauseDialog.addEventListener('close',()=>{releaseMovement();last=0;if(!dlg.open)canvas.focus();saveGame()});
document.getElementById('fullscreenButton').onclick=async()=>{
 try {
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(window.parent!==window&&window.parent.document.fullscreenElement)await window.parent.document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
 }catch{ /* The full viewport remains available. */ }
};
function exitToAula(){
 if(transition)return;saveGame();
 if(window.parent!==window)window.parent.postMessage({type:'paco:exit'},location.origin);
 else if(document.referrer&&new URL(document.referrer).origin===location.origin)location.assign(document.referrer);
 else location.assign(new URL(location.pathname.split('/events/paco/')[0]+'/',location.origin).href);
}
document.getElementById('exitGame').onclick=exitToAula;

let uiLast=0,uiCache=new Map();function textIf(el,value){if(el.textContent!==value)el.textContent=value}function updateFrameUI(frame){updateGuideClock();let t=performance.now();PacoCinema.tick(t);const visible=Boolean(activeZone)&&!PacoExplore.fishingActive&&!hammerBusy()&&!dlg.open&&!pauseDialog.open&&!transition;const clueVisible=!PacoExplore.fishingActive&&(scene.startsWith('library')||(scene==='campus'&&run.library.guide&&!run.library.music)||(scene==='workshop'&&run.library.song===1&&errand('apple')===1&&appleStage()===0))&&!run.library.music&&!visible&&!dlg.open&&!pauseDialog.open&&!transition;const door=visible&&portalSpec(activeZone.id);hint.dataset.kind=door?'door':visible?'action':'clue';const workshopClue=false;updateWorkshopGuide();let display=visible||((clueVisible||workshopClue)&&document.getElementById('workshopGuide').hidden)?'block':'none';if(hint.style.display!==display)hint.style.display=display;textIf(hint,visible?activeZone.label+' · '+(PacoClick.mode==='click'?'Selecciona el objetivo · acércate primero':door?'E / Espacio · '+(activeZone.id==='salida'?'Salir':activeZone.id.startsWith('office_')?'Elegir piso':'Abrir puerta'):'E / Espacio · Interactuar'):clueVisible?'Pista · '+libraryClue():workshopClue?'Pedido L-024 · '+nextLog():'');document.getElementById('interact').disabled=PacoClick.mode==='click'?!PacoClick.selected:!visible||!!transition;if(t-uiLast<200)return;uiLast=t;if(scene==='hub')hubHud();updateJournal();textIf(document.getElementById('globalHud'),(pacoFinalPreview?'VISTA PREVIA · sin ranking':run.practice?'PRÁCTICA · sin ranking':'DESAFÍO EI')+' · '+completeCount()+'/3\n'+timeText(campaignTime())+' · '+(PACO_TEST_MODE?'sin guardado':pacoFinalPreview?'vista previa':storageOK?'guardado local':'sin guardado'));textIf(status,transition?'Cambio de escenario…':blocked?'Paso bloqueado':player.moving?(motion.bend?'PACO agachado':sprinting()?'PACO corriendo':'PACO caminando'):'Explora e interactúa');textIf(info,debug?`X ${Math.round(player.x)} · Y ${Math.round(player.y)} · ${player.dir.toUpperCase()} · Frame ${Math.floor(player.phase/10*PacoApprovedPlayer.frames)+1}/${PacoApprovedPlayer.frames} · ${map.collisions.length} obstáculos`:'');}

let assistedMove=null;function updateAssistedMove(dt){const a=assistedMove;if(!a)return false;const dx=a.x-player.x,dy=a.y-player.y,d=Math.hypot(dx,dy);if(d<=1.4){assistedMove=null;player.moving=false;player.phase=0;a.onArrival();return true}if(!portalClearPath(player.x,player.y,a.x,a.y)){assistedMove=null;return false}player.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';const step=Math.min(d,P.speed*dt);const nx=player.x+dx/d*step,ny=player.y+dy/d*step;if(isBlocked(nx,ny)){assistedMove=null;return false}player.x=nx;player.y=ny;player.moving=true;advanceStride(step);return true}
function tick(t){if(launchActive){last=0;if(ready&&!newForm.hidden)renderTitleAvatar(t);requestAnimationFrame(tick);return}maybeSeasonFilm();updateGuideClock();if(PacoCinema.movieActive()){last=0;requestAnimationFrame(tick);return}renderInterval=last?t-last:16.7;let dt=last?Math.min(.05,(t-last)/1000):0;last=t;renderDt=dt;PacoExplore.tick(dt);if(pauseDialog.open){if(!avatarUI.avatarPanel.hidden)previewAvatar(t);if(t-uiLast>200){uiLast=t;updateJournal()}if(pauseRedraw){pauseRedraw=false;render()}requestAnimationFrame(tick);return}let pressed=new Set([...keys,...touches.values()]);let dx=Number(pressed.has('right'))-Number(pressed.has('left')),dy=Number(pressed.has('down'))-Number(pressed.has('up'));advancePose(dt,dx||dy||PacoClick.active);if((dx||dy)&&!hammerBusy()){if(dx&&!dy)player.dir=dx>0?'right':'left';else if(dy&&!dx)player.dir=dy>0?'down':'up';else if(!pressed.has(player.dir))player.dir=dy>0?'down':'up'}if(transition)transitionTick(dt);else if(!dlg.open&&!hammerBusy()&&!PacoExplore.fishingActive){if(dx||dy){PacoClick.cancel();assistedMove=null;}if(!updateAssistedMove(dt)&&!PacoClick.tick(dt))move(dx,dy,dt)}else {player.moving=false;player.phase=0}advanceCharacterVisual(dt);updateNpcRoutines(dt);updateQuestAnimation(t);PacoLiving.update(dt*(scene==='campus'&&campusMotion.value==='slow'?.45:1),{scene,enabled:!reducedMotion&&!transition&&!dlg.open&&!pauseDialog.open&&!debug&&(scene!=='campus'||campusMotion.value!=='off'),player,sky:campusFrame?.sky,winter:!!campusFrame?.winter,dancing:motion.dance,fishing:PacoExplore.fishingActive,onBird:w=>PacoSound.foley('bird',.45,Math.max(-1,Math.min(1,(w.x-player.x)/140))),free:(x,y)=>!isBlocked(x,y)&&!soleContact(Math.round(x),Math.round(y))&&Math.hypot(x-map.spawn.x,y-map.spawn.y)>36&&!map.interactions.some(z=>portalDistance(z,x,y)<32)});updatePianoPlayback(t);PacoEnvironment.update(dt,{scene,player,running:sprinting(),reduced:reducedMotion,disabled:debug||dlg.open||PacoExplore.fishingActive||scene==='campus'&&campusMotion.value==='off',transition:!!transition,quality:PacoEnvironment.effectQuality(graphicsQuality),free:(x,y)=>!isBlocked(x,y),material:(x,y)=>PacoEnvironment.materialAt(scene,x,y,campusFrame?.winter?scenes.campus.winter:scenes.campus.art,W,H,!!campusFrame?.winter)});render();if(!transition&&t-lastSave>1500)saveGame();requestAnimationFrame(tick)}
window.addEventListener('keydown',e=>{if(launchActive)return;if(PacoExplore.fishingActive){if(e.key==='Escape'){e.preventDefault();PacoExplore.cancelFishing();releaseMovement();canvas.focus();}else if(!e.repeat&&(e.key.toLowerCase()==='e'||e.key===' ')&&!e.target.closest?.('button')){e.preventDefault();PacoExplore.fishingAction();}return;}if(e.key==='Escape'&&!dlg.open&&!pauseDialog.open&&!transition&&ready){e.preventDefault();openPause(false);return}if(dlg.open||pauseDialog.open||transition||e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
 const k=e.key.toLowerCase();
 if(PacoClick.mode==='click'&&(keymap[k]||k==='shift'||k==='e'||k===' '))return;
 if(k==='b'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  e.preventDefault();if(!e.repeat)pose('dance');return;
 }
 if(e.target.closest?.('button,summary')||motion.dance&&e.repeat&&keymap[k])return;
 if(k==='v'&&!e.repeat&&ready){openPause();showAvatar()}else if(k==='z'&&!e.repeat){pose('bend')}else if(k==='shift'||keymap[k]){e.preventDefault();if(k==='shift'&&!PacoExplore.canRun()){if(!e.repeat)PacoExplore.runHint();return}const direction=k==='shift'?'sprint':keymap[k];heldPhysicalKeys.set(e.code||k,direction);keys.add(direction)}else if((k==='e'||k===' ')&&!e.repeat){e.preventDefault();interact()}else if(k==='c'&&!e.repeat&&pacoQA)toggle()});window.addEventListener('keyup',e=>{const k=e.key.toLowerCase(),direction=heldPhysicalKeys.get(e.code||k)||(k==='shift'?'sprint':keymap[k]);heldPhysicalKeys.delete(e.code||k);if(direction&&![...heldPhysicalKeys.values()].includes(direction))keys.delete(direction)});window.addEventListener('blur',()=>{releaseMovement()});document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseMovement();saveGame()}});window.addEventListener('pagehide',()=>saveGame());
for(let b of document.querySelectorAll('[data-dir]')){b.addEventListener('pointerdown',e=>{e.preventDefault();if(transition||dlg.open||pauseDialog.open||PacoClick.mode==='click')return;PacoClick.cancel();canvas.focus({preventScroll:true});b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.dir)});for(let type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,e=>touches.delete(e.pointerId))}
document.getElementById('reset').onclick=()=>{if(ready&&!transition){if(pauseDialog.open)pauseDialog.close();reset();saveGame();canvas.focus()}};document.getElementById('debug').onclick=()=>{toggle();canvas.focus()};document.getElementById('pacoFishingAction').onclick=()=>{PacoExplore.fishingAction();if(!dlg.open)canvas.focus({preventScroll:true})};document.getElementById('pacoFishingExit').onclick=()=>{PacoExplore.cancelFishing();releaseMovement();canvas.focus({preventScroll:true})};document.getElementById('interact').onclick=()=>{interact();if(!dlg.open&&!pauseDialog.open&&!transition)canvas.focus()};document.getElementById('graphicsQuality').onchange=e=>{graphicsQuality=e.target.value;resizeWorld();pauseRedraw=true;saveGame()};document.getElementById('previewReplay').onclick=()=>{if(!pacoFinalPreview)return;if(pauseDialog.open)pauseDialog.close();previewFinale()};document.getElementById('previewExit').onclick=leaveFinalPreview;document.getElementById('zoom').onchange=e=>{zoom=Number(e.target.value);cameraX=cameraY=null;pauseRedraw=true;saveGame();if(!pauseDialog.open)canvas.focus()};
const hubMap={"name":"Centro de Misiones EI","version":"7.0","width":1408,"height":1056,"artWidth":1408,"artHeight":1056,"viewHeight":1056,"background":"mission-hall.webp","spawn":{"x":704,"y":778,"direction":"up"},"player":{"radius":9,"height":82,"speed":155,"frameMs":90},"collisions":[{"id":"norte","points":[[0,0],[1408,0],[1408,218],[0,218]],"depth":218,"kind":"furniture"},{"id":"oeste","points":[[0,0],[145,0],[145,1056],[0,1056]],"depth":1056,"kind":"furniture"},{"id":"este","points":[[1260,0],[1408,0],[1408,1056],[1260,1056]],"depth":1056,"kind":"furniture"},{"id":"sur_oeste","points":[[0,950],[611,950],[611,1056],[0,1056]],"depth":1056,"kind":"furniture"},{"id":"sur_este","points":[[797,950],[1408,950],[1408,1056],[797,1056]],"depth":1056,"kind":"furniture"},{"id":"muro_inferior_izq","points":[[354,903],[602,903],[602,1056],[354,1056]],"depth":1056,"kind":"furniture"},{"id":"muro_inferior_der","points":[[810,903],[1054,903],[1054,1056],[810,1056]],"depth":1056,"kind":"furniture"},{"id":"recepcion","points":[[558,192],[848,192],[848,307],[558,307]],"depth":307,"kind":"furniture"},{"id":"planta_1","points":[[470,174],[528,174],[528,246],[470,246]],"depth":246,"kind":"furniture"},{"id":"planta_2","points":[[872,174],[934,174],[934,246],[872,246]],"depth":246,"kind":"furniture"},{"id":"biblioteca","points":[[172,266],[346,266],[346,377],[172,377]],"depth":377,"kind":"furniture"},{"id":"taller","points":[[390,266],[564,266],[564,377],[390,377]],"depth":377,"kind":"furniture"},{"id":"oficinas","points":[[961,266],[1135,266],[1135,377],[961,377]],"depth":377,"kind":"furniture"},{"id":"premio_mayor","points":[[585,486],[825,486],[825,645],[585,645]],"depth":645,"kind":"furniture"},{"id":"terminal","points":[[120,436],[364,436],[364,658],[120,658]],"depth":658,"kind":"furniture"},{"id":"ranking","points":[[1010,436],[1309,436],[1309,653],[1010,653]],"depth":653,"kind":"furniture"},{"id":"planta_terminal","points":[[354,500],[405,500],[405,620],[354,620]],"depth":620,"kind":"furniture"},{"id":"planta_ranking","points":[[977,545],[1026,545],[1026,639],[977,639]],"depth":639,"kind":"furniture"},{"id":"sala_izq","points":[[130,720],[422,720],[422,875],[130,875]],"depth":875,"kind":"furniture"},{"id":"sala_der","points":[[986,720],[1276,720],[1276,875],[986,875]],"depth":875,"kind":"furniture"},{"id":"jardin_izq","points":[[145,910],[340,910],[340,980],[145,980]],"depth":980,"kind":"furniture"},{"id":"jardin_der","points":[[1062,910],[1257,910],[1257,980],[1062,980]],"depth":980,"kind":"furniture"},{"id":"planta_puerta_izq","points":[[478,907],[535,907],[535,1022],[478,1022]],"depth":1022,"kind":"furniture"},{"id":"planta_puerta_der","points":[[878,907],[935,907],[935,1022],[878,1022]],"depth":1022,"kind":"furniture"},{"id":"exterior_esquina_izq","points":[[0,872],[94,872],[94,1056],[0,1056]],"depth":1056,"kind":"furniture"},{"id":"exterior_esquina_der","points":[[1312,872],[1408,872],[1408,1056],[1312,1056]],"depth":1056,"kind":"furniture"}],"occluders":[{"id":"recepcion","points":[[558,192],[848,192],[848,307],[558,307]],"depth":307,"kind":"furniture"},{"id":"planta_1","points":[[470,174],[528,174],[528,246],[470,246]],"depth":246,"kind":"furniture"},{"id":"planta_2","points":[[872,174],[934,174],[934,246],[872,246]],"depth":246,"kind":"furniture"},{"id":"biblioteca","points":[[172,266],[346,266],[346,377],[172,377]],"depth":377,"kind":"furniture"},{"id":"taller","points":[[390,266],[564,266],[564,377],[390,377]],"depth":377,"kind":"furniture"},{"id":"oficinas","points":[[961,266],[1135,266],[1135,377],[961,377]],"depth":377,"kind":"furniture"},{"id":"premio_mayor","points":[[585,486],[825,486],[825,645],[585,645]],"depth":645,"kind":"furniture"},{"id":"terminal","points":[[120,436],[364,436],[364,658],[120,658]],"depth":658,"kind":"furniture"},{"id":"ranking","points":[[1010,436],[1309,436],[1309,653],[1010,653]],"depth":653,"kind":"furniture"},{"id":"planta_terminal","points":[[354,500],[405,500],[405,620],[354,620]],"depth":620,"kind":"furniture"},{"id":"planta_ranking","points":[[977,545],[1026,545],[1026,639],[977,639]],"depth":639,"kind":"furniture"},{"id":"sala_izq","points":[[130,720],[422,720],[422,875],[130,875]],"depth":875,"kind":"furniture"},{"id":"sala_der","points":[[986,720],[1276,720],[1276,875],[986,875]],"depth":875,"kind":"furniture"},{"id":"jardin_izq","points":[[145,910],[340,910],[340,980],[145,980]],"depth":980,"kind":"furniture"},{"id":"jardin_der","points":[[1062,910],[1257,910],[1257,980],[1062,980]],"depth":980,"kind":"furniture"},{"id":"planta_puerta_izq","points":[[478,907],[535,907],[535,1022],[478,1022]],"depth":1022,"kind":"furniture"},{"id":"planta_puerta_der","points":[[878,907],[935,907],[935,1022],[878,1022]],"depth":1022,"kind":"furniture"}],"interactions":[{"id":"hub_npc","label":"Coordinador de misiones","x":630,"y":320,"w":148,"h":50},{"id":"hub_library","label":"Premio · Biblioteca","x":192,"y":387,"w":132,"h":42},{"id":"hub_workshop","label":"Premio · Taller","x":413,"y":387,"w":130,"h":42},{"id":"hub_office","label":"Premio · Oficinas","x":982,"y":387,"w":130,"h":42},{"id":"hub_grand","label":"Gran premio EI","x":642,"y":659,"w":125,"h":45},{"id":"hub_timer","label":"Registro de tiempos","x":178,"y":670,"w":143,"h":40},{"id":"hub_ranking","label":"Clasificación local","x":1080,"y":665,"w":146,"h":40},{"id":"salida","label":"Salir al campus","x":640,"y":793,"w":128,"h":30}]};
const hubAssets={"map": "assets/mission-hall.webp", "mask": "assets/asset-25.png"};
// V7 mission adapter: replace the three completion hooks when production missions are ready.
const missionNames={library:'Biblioteca',workshop:'Taller logístico',office:'Oficinas'};
const missionIds=Object.keys(missionNames), rankingKey=pacoStoragePrefix+'ranking';
const newRun=()=>({id:globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random(),started:null,finished:null,name:'PACO',avatar:PacoAvatar.clean(),playerVariant:0,practice:PACO_TEST_MODE||pacoFinalPreview||!pacoProfileScope,missions:Object.fromEntries(missionIds.map(id=>[id,{start:null,end:null,claimed:false}])),library:{notes:[],song:0,music:false,reading:false,fragments:false,guide:false,search:{books:0,bench:0,box:0},errands:{cat:0,apple:0},appleStage:0},met:[],introSeen:false,storyVersion:15,grandClaimed:false,exploration:PacoExplore.clean(null)});
let run=newRun();let rank=[];if(!PACO_TEST_MODE)try{let parsed=JSON.parse(localStorage.getItem(rankingKey)||'[]');if(Array.isArray(parsed))rank=parsed.filter(r=>r&&Number.isFinite(r.ms)&&r.ms>=0&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.date==='string').sort((a,b)=>a.ms-b.ms||a.date.localeCompare(b.date)).slice(0,100);}catch(e){}
const now=()=>Date.now();
function startCampaign(){if(run.started===null){run.started=now();saveGame()}}
function startMission(id){startCampaign();let m=run.missions[id];if(m.start===null){m.start=now();PacoCinema.mission(id,false);saveGame()}}
function finishMission(id){startMission(id);let m=run.missions[id];if(m.end!==null)return;m.end=now();PacoLiving.celebrate();PacoCinema.mission(id,true);if(!reducedMotion)celebration=run;if(missionIds.every(k=>run.missions[k].end!==null)){run.finished=now();let row={id:run.id,name:run.name,ms:Math.max(0,run.finished-run.started),missions:Object.fromEntries(missionIds.map(k=>[k,Math.max(0,run.missions[k].end-run.missions[k].start)])),date:new Date().toISOString(),explorePoints:PacoExplore.points()};if(!PACO_TEST_MODE&&!run.practice&&!rank.some(r=>r.id===row.id)){rank.push(row);rank.sort((a,b)=>a.ms-b.ms||a.date.localeCompare(b.date));rank=rank.slice(0,100);try{localStorage.setItem(rankingKey,JSON.stringify(rank))}catch(e){}}}saveGame();message.textContent='¡Recompensa desbloqueada! Visita el Centro de Misiones.';PacoSound.emit('mission');}
function timeText(ms){if(ms===null||!Number.isFinite(ms))return '—';let s=Math.floor(ms/1000),m=Math.floor(s/60),h=Math.floor(m/60);return [h,m%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')}
function missionTime(id){let m=run.missions[id];return m.start===null?null:Math.max(0,(m.end??now())-m.start)}
function campaignTime(){return run.started===null?null:Math.max(0,(run.finished??now())-run.started)}
function completeCount(){return missionIds.filter(id=>run.missions[id].end!==null).length}
function hubHud(){let h=document.getElementById('logHud');h.hidden=false;let content='<strong>DESAFÍO EI · '+completeCount()+'/3</strong>Tiempo total: '+timeText(campaignTime())+'<div class="bar"><i style="width:'+completeCount()/3*100+'%"></i></div>';if(h.dataset.content!==content){h.innerHTML=content;h.dataset.content=content}}
function hubNpc(){let count=completeCount();let summary=missionIds.map(id=>missionNames[id]+': '+(run.missions[id].end!==null?'Completada':run.missions[id].start!==null?'En curso':'Pendiente')).join('\n');if(count===3)return logDialog('¡Felicitaciones, PACO!','Completaste los tres desafíos de EI. Tu tiempo total es '+timeText(campaignTime())+'. El premio mayor está desbloqueado. Recoge los premios en sus pedestales.\n\n'+summary,[['Consultar clasificación',showRanking]]);return logDialog('Coordinador de misiones EI','Bienvenido, PACO. Supera la biblioteca, el taller logístico y las oficinas. Cada misión desbloquea un premio; al completar las tres aparecerá el trofeo central.\n\n'+summary,[[run.started===null?'Iniciar desafío':'Continuar explorando',()=>{startCampaign();dlg.close()}],['Consultar tiempos',showTimes]])}
function showTimes(){if(pacoFinalPreview)return logDialog('Tiempos de demostración','Vista previa del final: los tiempos no corresponden a una partida real y no se registran en el ranking.');logDialog('Registro de tiempos','Tiempo total del desafío: '+timeText(campaignTime())+'\n\n'+missionIds.map(id=>missionNames[id]+' · '+timeText(missionTime(id))+' · '+(run.missions[id].end!==null?'Finalizada':run.missions[id].start!==null?'En curso':'Sin iniciar')).join('\n')+'\n\n'+(PACO_TEST_MODE?'Tiempos temporales de esta sesión. No se guardan.':'El reloj incluye desplazamientos, diálogos y tiempo fuera del juego hasta terminar la tercera misión. Las pruebas rápidas no entran en el ranking.'))}
function showRanking(){if(officialPaco)return requestGlobalRanking(false);if(PACO_TEST_MODE||pacoFinalPreview)return logDialog('Ranking desactivado','Estamos probando el evento. Los tiempos son temporales y no se registran marcas.');let lines=rank.slice(0,10).map((r,i)=>(i+1)+'. '+r.name+'  ·  '+timeText(r.ms)+'  ·  '+r.date.slice(0,10));logDialog('Ranking local · mejores tiempos',lines.length?lines.join('\n')+'\n\nSolo partidas completas sin accesos de prueba. Clasificación local por tiempo total.': 'Todavía no hay partidas completas. Termina las tres misiones para registrar tu marca.',[['Ver ranking de exploración',showExplorationRanking],['Continuar',()=>dlg.close()]]);}
function showExplorationRanking(){if(officialPaco)return requestGlobalRanking(true);if(PACO_TEST_MODE||pacoFinalPreview)return logDialog('Ranking desactivado','Las partidas de prueba no registran posiciones. Tus puntos temporales: '+PacoExplore.points()+'/500.');const score=r=>Math.max(0,Math.min(500,Number.isInteger(r.explorePoints)?r.explorePoints:0));const rows=rank.slice().sort((a,b)=>score(b)-score(a)||a.ms-b.ms||a.date.localeCompare(b.date));const lines=rows.slice(0,10).map((r,i)=>(i+1)+'. '+r.name+' · '+score(r)+' pts · '+timeText(r.ms));logDialog('Ranking local · exploradores','Tus puntos: '+PacoExplore.points()+'/500\n\n'+(lines.length?lines.join('\n'):'Completa las tres misiones para registrar tu posición.')+'\n\nPuntos primero; en caso de empate, menor tiempo real. Las marcas de velocidad se conservan.',[['Ver mejores tiempos',showRanking],['Continuar',()=>dlg.close()]]);}
let rankingRequest=null;
function requestGlobalRanking(explore){
 rankingRequest=explore;logDialog('Ranking global · Campus EI','Consultando las marcas oficiales de Aula EI…',[['Cerrar',()=>{rankingRequest=null;dlg.close()}]]);
 window.parent.postMessage({type:'paco:rank-request',explore},location.origin);
}
window.addEventListener('message',e=>{
 if(!officialPaco||e.origin!==location.origin||e.source!==window.parent||e.data?.type!=='paco:rank-response'||rankingRequest!==e.data.explore||!dlg.open)return;
 const explore=rankingRequest;rankingRequest=null;
 const rows=Array.isArray(e.data.rows)?e.data.rows:[];
 const visible=rows.slice(0,10);const own=rows.find(x=>x.is_me);if(!explore&&own&&!visible.includes(own))visible.push(own);
 const lines=visible.map(x=>x.position+'. '+x.player_name+' · '+(explore?x.points+' pts · '+timeText(Number(x.ms)):x.total_points+' pts ('+x.history_points+' + '+x.game_points+')'+(x.first_finisher?' · Primer finalista':'')+(x.is_me?' · Tú':'')));
 logDialog('Ranking global · '+(explore?'Exploradores':'Aliado de la mejora'),e.data.error?'No fue posible consultar el ranking. Intenta nuevamente.':lines.length?lines.join('\n'):'Todavía no hay partidas oficiales terminadas.',[[explore?'Ver clasificación final':'Ver exploradores',()=>requestGlobalRanking(!explore)],['Continuar',()=>dlg.close()]]);
});
function hubInteract(z){if(z.id==='hub_npc')return hubNpc();if(z.id==='hub_timer')return showTimes();if(z.id==='hub_ranking')return showRanking();if(z.id==='hub_grand'){if(completeCount()<3)return logDialog('Gran premio EI','Completa las tres misiones para desbloquear el trofeo central. Progreso: '+completeCount()+'/3.');if(run.grandClaimed){logDialog('Trofeo de excelencia EI','Ya reclamaste el gran premio. ¡Excelente trabajo!',[[pacoFinalPreview?'Repetir cinemática final':'Ver cierre de aventura',()=>{finalFeature('¡'+run.name+', héroe de Electroingeniería!'); }]]);showPremiumReward('grand');return}if(!missionIds.every(id=>run.missions[id].claimed))return logDialog('Reúne las tres medallas','Reclama las medallas de Biblioteca, Taller Logístico y Oficinas antes de recibir el trofeo central.');return logDialog('¡Trofeo de excelencia EI!','Tu esfuerzo y tus conocimientos han desbloqueado el gran premio. Tiempo: '+timeText(campaignTime()),[['Reclamar trofeo',()=>{run.grandClaimed=true;saveGame();finalFeature('¡'+run.name+', héroe de Electroingeniería! Tiempo total: '+timeText(campaignTime()));}]])}let id=z.id.replace('hub_','');let m=run.missions[id];if(!m)return;if(m.end===null)return logDialog('Premio · '+missionNames[id],'Todavía no está desbloqueado. Finaliza la misión correspondiente para obtenerlo.');if(m.claimed){logDialog('Premio obtenido · '+missionNames[id],pacoFinalPreview?'Demostración · medalla en exposición.':'Tiempo registrado: '+timeText(missionTime(id))+'. El premio permanece en exposición.');showPremiumReward(id);return}return logDialog('¡Recompensa disponible! · '+missionNames[id],'Misión completada en '+timeText(missionTime(id))+'.',[['Reclamar medalla',()=>{m.claimed=true;saveGame();logDialog('¡Medalla obtenida!','La recompensa queda registrada en tu vitrina.');showPremiumReward(id)}]])}
function resetTestRun(){if(!PACO_TEST_MODE||transition)return;run=newRun();hammerEffect=null;resetMiloTrail();rank=[];Object.assign(log,newWorkshopLog());Object.assign(office,newOfficeLog());propMotion.clear();revealed.clear();if(dlg.open)dlg.close();if(pauseDialog.open)pauseDialog.close();reset();updateJournal();if(!pacoQA&&!levelLab)introStory()}
function testJump(id){if(!PACO_TEST_MODE||!ready||transition)return;if(pauseDialog.open)pauseDialog.close();if(dlg.open)dlg.close();releaseMovement();changeScene(id==='office'?'office1':id);setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);canvas.focus()}
function resetTestMission(id){if(!PACO_TEST_MODE||transition||!missionIds.includes(id))return;run.missions[id]={start:null,end:null,claimed:false};if(id==='library'){run.library=newRun().library;propMotion.clear();hammerEffect=null;resetMiloTrail()}if(id==='workshop')Object.assign(log,newWorkshopLog());if(id==='office')Object.assign(office,newOfficeLog());run.grandClaimed=false;run.finished=null;const started=missionIds.map(k=>run.missions[k].start).filter(x=>x!==null);run.started=started.length?Math.min(...started):null;revealed.clear();if(dlg.open)dlg.close();if(pauseDialog.open)pauseDialog.close();changeScene(id==='office'?'office1':id);setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);releaseMovement();updateJournal();canvas.focus()}
function confirmTestReset(){logDialog('Nueva prueba','Reinicia las tres misiones, premios, luces y tiempos de esta sesión. No se modifican partidas históricas.',[['Confirmar nueva prueba',resetTestRun],['Cancelar',()=>dlg.close()]])}
function testMissionMenu(){logDialog('Reiniciar una misión','Solo se reinicia la misión seleccionada y el trofeo general. Las demás conservan su avance temporal.',missionIds.map(id=>['Reiniciar '+missionNames[id],()=>resetTestMission(id)]))}
function confirmNewRun(){if(pacoFinalPreview)return leaveFinalPreview();if(PACO_TEST_MODE)return confirmTestReset();saveGame();dlg.close();openTitleMenu();showNewPartida()}
// Biblioteca: reto provisional de notas y lectura, independiente de contenidos de producción.
// Fragmentos de dos villancicos tradicionales de dominio público, transpuestos a Do mayor.
// Traditional public-domain melodies, in C; original arrangement. Units: eighth notes (6/8), quarter notes (4/4).
function concertScore(name,unit,phrases,manual){const notes=[],beats=[],harmony=[];for(const p of phrases){for(let i=0;i<p.notes.length;i++){notes.push(p.notes[i]);beats.push(p.beats[i]);harmony.push(p.chord)}}return {name,unit,notes,beats,harmony,manual}}
const carols=[concertScore('Noche de paz',.285,[{"notes":[4,5,4],"beats":[3,1,2],"chord":"C"},{"notes":[2],"beats":[6],"chord":"C"},{"notes":[4,5,4],"beats":[3,1,2],"chord":"C"},{"notes":[2],"beats":[6],"chord":"C"},{"notes":[8,8],"beats":[4,2],"chord":"G7"},{"notes":[6],"beats":[6],"chord":"G7"},{"notes":[7,7],"beats":[4,2],"chord":"C"},{"notes":[4],"beats":[6],"chord":"C"},{"notes":[5,5,7,6,5],"beats":[4,2,3,1,2],"chord":"F"},{"notes":[4,5,4,2],"beats":[3,1,2,6],"chord":"C"},{"notes":[5,5,7,6,5],"beats":[4,2,3,1,2],"chord":"F"},{"notes":[4,5,4,2],"beats":[3,1,2,6],"chord":"C"},{"notes":[8,8,10,8,6],"beats":[4,2,3,1,2],"chord":"G7"},{"notes":[7,9],"beats":[6,6],"chord":"C"},{"notes":[7,4,2,4,3,1,0],"beats":[2,2,2,3,1,2,6],"chord":"C"}],23),concertScore('Jingle Bells',.43,[{"notes":[2,2,2],"beats":[1,1,2],"chord":"C"},{"notes":[2,2,2],"beats":[1,1,2],"chord":"C"},{"notes":[2,4,0,1],"beats":[1,1,1.5,0.5],"chord":"C"},{"notes":[2],"beats":[4],"chord":"C"},{"notes":[3,3,3,3],"beats":[1,1,1.5,0.5],"chord":"F"},{"notes":[3,2,2,2,2],"beats":[1,1,1,0.5,0.5],"chord":"C"},{"notes":[2,1,1,2],"beats":[1,1,1,1],"chord":"G7"},{"notes":[1,4],"beats":[2,2],"chord":"G7"},{"notes":[2,2,2],"beats":[1,1,2],"chord":"C"},{"notes":[2,2,2],"beats":[1,1,2],"chord":"C"},{"notes":[2,4,0,1],"beats":[1,1,1.5,0.5],"chord":"C"},{"notes":[2],"beats":[4],"chord":"C"},{"notes":[3,3,3,3],"beats":[1,1,1.5,0.5],"chord":"F"},{"notes":[3,2,2,2,2],"beats":[1,1,1,0.5,0.5],"chord":"C"},{"notes":[4,4,3,1],"beats":[1,1,1,1],"chord":"G7"},{"notes":[0],"beats":[4],"chord":"C"}],26)];
const noteNames=['Do₄','Re₄','Mi₄','Fa₄','Sol₄','La₄','Si₄','Do₅','Re₅','Mi₅','Fa₅'];
function carolPrompt(){const c=carols[run.library.song],i=run.library.notes.length;return c?'Toca la primera parte con ayuda de la partitura. El piano interpretará el final automáticamente.\n'+Math.min(i,pianoManualCount(c))+'/'+pianoManualCount(c)+' notas correctas':'¡La Navidad llegó!'}
// Each object has an authored surface/foot anchor and a separate reachable interaction.
const libraryProps=[
 {id:'books',scene:'library',zone:'libros',x:1058,y:532,dx:46,depth:655,kind:'books',title:'Libros sobre la mesa',action:'Desplazar los libros',clue:'Revisa la mesa de lectura, en el lado derecho de la biblioteca.',paper:'Partitura I · Noche de paz · Primera mitad.'},
 {id:'bench',scene:'library',zone:'bench',x:254,y:714,dx:55,kind:'bench',title:'Banquito de recepción',action:'Correr el banquito',clue:'En recepción hay un banquito auxiliar; mira debajo.',paper:'Partitura II · Noche de paz · Segunda mitad.'},
 {id:'box',scene:'library',zone:'npc_v8_caroler',x:0,y:0,dx:0,kind:'npc',title:'Cantante navideño',action:'Pedir la partitura',clue:'El cantante te espera junto al piano de la biblioteca.',paper:'Partitura III · Jingle Bells · Estribillo completo.'}
];
// The tabletop interaction is approached from the west aisle; the stool from the reception aisle.
Object.assign(libraryMap.interactions.find(z=>z.id==='libros'),{x:992,y:490,w:31,h:129,label:'Mesa de lectura'});
libraryMap.interactions.push({id:'bench',label:'Banquito de recepción',x:190,y:693,w:160,h:56});
Object.assign(libraryMap.interactions.find(z=>z.id==='recepcion'),{x:115,y:688,w:68,h:59});
const propMotion=new Map();
let libraryPropAtlas,scoreArt,scoreReveal=null;
const libraryMotionRows={books:0,bench:1,score:2,tome:3,bell:4};
const libraryMotionFrames=12,libraryMotionCell=256,libraryMotionDuration=720;
let libraryStationMotion=null,libraryNoteMotion=null;
function librarySprite(c,kind,frame,x,y,w,h=w){if(!libraryPropAtlas)return false;const row=libraryMotionRows[kind];if(row===undefined)return false;const cell=Math.max(0,Math.min(libraryMotionFrames-1,Math.floor(frame)));c.imageSmoothingEnabled=false;c.drawImage(libraryPropAtlas,cell*libraryMotionCell,row*libraryMotionCell,libraryMotionCell,libraryMotionCell,x-w/2,y-h*60/64,w,h);return true}
function propProgress(p,now=performance.now()){return propState(p)>0?(reducedMotion?1:Math.max(0,Math.min(1,(now-(propMotion.get(run.id+p.id)??-10000))/libraryMotionDuration))):0}
function propFrame(p,now=performance.now()){return Math.min(11,Math.floor(propProgress(p,now)*12))}
function animateLibraryStation(id){if(scene==='library2'&&['library_archive','library_reading'].includes(id)||scene==='library'&&id==='recepcion')libraryStationMotion={id,scene,at:performance.now()};}
const libraryStationAnchors={library_archive:{scene:'library2',x:260,y:460,depth:492,kind:'tome',size:52},library_reading:{scene:'library2',x:700,y:465,depth:520,kind:'tome',size:52},recepcion:{scene:'library',x:163,y:628,depth:681,kind:'bell',size:30}};
function libraryStationRenderables(){
 const now=performance.now(),m=libraryStationMotion;
 if(m&&m.scene===scene&&!dlg.open&&m.closedAt===undefined)m.closedAt=now;
 return Object.entries(libraryStationAnchors).filter(([,a])=>a.scene===scene).map(([id,a])=>{
  const active=m?.id===id&&m.scene===scene,age=active?Math.max(0,now-m.at):0,closing=active&&m.closedAt!==undefined;
  let frame=0;
  if(active&&a.kind==='bell'){frame=reducedMotion||age>1000?0:Math.floor(age/83)%12;}
  else if(active){const opened=reducedMotion?1:Math.min(1,age/660);const closed=closing?(reducedMotion?1:Math.min(1,(now-m.closedAt)/450)):0;frame=Math.floor(opened*(1-closed)*11);}
  return {id:'station_'+id,depth:a.depth,draw(){ctx.save();renderContactShadow(a.x,a.y,a.size*.34,a.size*.07,c=>librarySprite(c,a.kind,frame,a.x,a.y,a.size));librarySprite(ctx,a.kind,frame,a.x,a.y,a.size);ctx.restore()}};
 });
}
function drawLibraryNote(){if(scene!=='library'||!libraryNoteMotion||!dlg.open||!dlg.classList.contains('piano-mode'))return;const age=performance.now()-libraryNoteMotion.at;if(age>900)return;const q=reducedMotion?0:age/900;ctx.save();ctx.globalAlpha=1-q;ctx.fillStyle='#ffe6a4';ctx.strokeStyle='#493626';ctx.lineWidth=1;ctx.font='bold 18px monospace';const x=674+libraryNoteMotion.key*6,y=245-q*34;ctx.strokeText('♪',x,y);ctx.fillText('♪',x,y);ctx.restore()}

function propState(p){return run.library.search?.[p.id]??0}
function propPosition(p){const q=propProgress(p);return{x:p.x+p.dx*q*q*(3-2*q),y:p.y}}
function libraryPropBlocked(x,y){if(scene!=='library')return false;const p=libraryProps[1],q=propPosition(p);return Math.abs(x-q.x)<17+P.radius&&Math.abs(y-q.y)<8+P.radius}

let miloAtlas,hammerEffect=null,miloFollower=null,miloTrail=[];
function resetMiloTrail(){miloFollower=null;miloTrail=[]}
function appleStage(){return run.library.appleStage??0}
function questVisible(n){
 if(run.library.song!==1)return false;
 if(n.item==='cat')return errand('cat')===1;
 if(errand('apple')!==1)return false;
 return n.item==='tree'?appleStage()<2:n.item==='apple'?appleStage()===2&&!hammerBusy():false;
}
const appleTrunk={x:224,y:466,depth:482};
function placeAppleTree(tree,apple){
 const m=scenes.campus.mask,free=(x,y,radius=10)=>{if(x<24||y<24||x>W-24||y>H-24)return false;for(let dy=-radius;dy<=radius;dy+=radius/2)for(let dx=-radius;dx<=radius;dx+=radius/2)if(m[((y+dy)*W+x+dx)*4]>127)return false;return !npcList.some(n=>n!==tree&&n!==apple&&n.scene==='campus'&&Math.hypot(n.x-x,n.y-y)<32)&&!campusMap.interactions.some(z=>x>=z.x-10&&x<=z.x+z.w+10&&y>=z.y-10&&y<=z.y+z.h+10)};
 // The visible strip between the blossom canopy and the trunk is wide
 // enough for the fruit. Keep PACO on the open approach east of the trunk.
 let spot=null,landing=null;
 if(free(248,497,6)&&free(218,497,2)){
  spot={x:248,y:497};landing={x:218,y:497};
 }
 for(const side of [1,-1]){if(spot)break;for(const y of [490,496,502,508,514,520]){if(spot)break;for(const dx of [39,45,51,57,63,69,75]){const x=appleTrunk.x+side*dx;if(!free(x,y))continue;const drops=[[x+side*22,y+14],[x+side*12,y+20],[x,y+22],[x+side*24,y]];const p=drops.map(([x,y])=>({x,y})).find(q=>free(q.x,q.y));if(p){spot={x,y};landing=p;break}}}}
 if(!spot){tree.unplaced=apple.unplaced=true;return}
 Object.assign(tree,spot,{unplaced:false});Object.assign(apple,landing,{unplaced:false})
}
function treeStrikeSpot(){return questItems.find(n=>n.item==='tree')}
function canStrikeTree(){const n=treeStrikeSpot();return scene==='campus'&&!n.unplaced&&player.y>=appleTrunk.depth+4&&Math.hypot(player.x-n.x,player.y-n.y)<=13&&!isBlocked(player.x,player.y)}
function treeAssistReady(){const n=treeStrikeSpot();return scene==='campus'&&!n.unplaced&&player.y>=appleTrunk.depth+4&&Math.hypot(player.x-n.x,player.y-n.y)<=32&&!isBlocked(player.x,player.y)&&!isBlocked(n.x,n.y)&&portalClearPath(player.x,player.y,n.x,n.y)}
function errandHint(id){return id==='cat'?errandsInfo.cat.hint:appleStage()===0?'Entra al taller y pide a Camilo el mazo de madera.':appleStage()===1?'Ve al manzano del sendero occidental y colócate sobre la pequeña marca junto al tronco.':'Recoge la manzana caída junto al manzano.'}
function hammerBusy(){return !!hammerEffect&&hammerEffect.scene===scene}
function hammerKeeperSpeak(n){
 logDialog('Camilo · Herramientas','¡Hola, PACO! La bibliotecaria necesita una manzana para el coro. Te presto este mazo de madera. Colócate junto al tronco, en la marca del suelo, y da un golpe suave.',[['Pedir mazo',()=>{if(scene!=='workshop'||run.library.song!==1||errand('apple')!==1||appleStage()!==0)return;run.library.appleStage=1;saveGame();logDialog('¡Mazo obtenido!','El mazo está en tu mochila. Regresa al campus y busca el manzano del sendero occidental.',[['Continuar',()=>dlg.close()]]);const im=document.getElementById('npcPortrait');im.src=npcAssets.quest_hammer;im.hidden=false;beginItemReveal(npcImages.quest_hammer)}],['Consultar novedad logística',()=>talkStory(n)]]);
 const im=document.getElementById('npcPortrait');im.src=npcAssets[n.id];im.hidden=false
}
function toolQuest(n){
 if(!questVisible(n))return;
 if(appleStage()===0)return logDialog('Manzano','La manzana está en una rama alta. Entra al taller y pide el mazo a Camilo.');
 if(!canStrikeTree()&&!treeAssistReady())return logDialog('Manzano','Acércate al lado despejado del tronco. PACO se alineará automáticamente cuando estés dentro del alcance seguro.',[['Entendido',()=>dlg.close()]]);
 if(!canStrikeTree()&&treeAssistReady())return logDialog('Manzano','PACO puede acercarse automáticamente al punto de golpeo. El camino está libre.',[['Acercarse al manzano',()=>{if(!treeAssistReady())return;dlg.close();const spot=treeStrikeSpot();assistedMove={x:spot.x,y:spot.y,onArrival:()=>toolQuest(n)};releaseMovement()}]]);
 logDialog('Manzano','Listo. Estás junto al tronco. Un golpe suave hará caer la manzana.',[['Golpear el árbol',()=>{if(appleStage()!==1||hammerBusy()||!questVisible(n)||!canStrikeTree())return;hammerEffect={scene,at:performance.now(),x:player.x,y:player.y,side:player.x<appleTrunk.x?1:-1,hit:false};player.dir=hammerEffect.side===1?'right':'left';releaseMovement();player.moving=false;player.phase=0;dlg.close()}]]);
}
function updateQuestAnimation(t){
 if(hammerEffect&&t-hammerEffect.at>=(reducedMotion?100:440)&&!hammerEffect.hit){hammerEffect.hit=true;PacoSound.emit('impact')}
 if(hammerEffect&&t-hammerEffect.at>=(reducedMotion?180:1640)){run.library.appleStage=2;hammerEffect=null;saveGame();PacoSound.emit('impact');message.textContent='¡La manzana cayó! Recógela del suelo.'}
 if(errand('cat')!==2){resetMiloTrail();return}
 const last=miloTrail[miloTrail.length-1];if(!last||Math.hypot(player.x-last.x,player.y-last.y)>5){miloTrail.push({x:player.x,y:player.y});if(miloTrail.length>40)miloTrail.shift()}
 if(!miloFollower){const candidates=[[0,28],[-28,0],[28,0],[0,-28]];const p=candidates.map(([dx,dy])=>({x:player.x+dx,y:player.y+dy})).find(p=>!isBlocked(p.x,p.y));if(!p)return;miloFollower={...p,dir:'down',moving:false,phase:0}}
 let remaining=34,target=miloTrail[miloTrail.length-1];for(let i=miloTrail.length-1;i>0&&remaining>0;i--){const b=miloTrail[i],a=miloTrail[i-1],dist=Math.hypot(b.x-a.x,b.y-a.y);if(dist>=remaining){const f=remaining/dist;target={x:b.x+(a.x-b.x)*f,y:b.y+(a.y-b.y)*f};remaining=0}else{remaining-=dist;target=a}}
 if(remaining>0||!target){miloFollower.moving=false;orientMilo(miloFollower);return}
 const c=miloFollower,dx=target.x-c.x,dy=target.y-c.y,dist=Math.hypot(dx,dy);c.moving=false;
 if(dist>1.8){const step=Math.min(dist,P.speed*renderDt*1.12),nx=c.x+dx/dist*step,ny=c.y+dy/dist*step;
 if(!isBlocked(nx,ny)){c.x=nx;c.y=ny;c.moving=true;c.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';c.phase=(c.phase+renderDt*9)%4}else if(dist>65&&!isBlocked(target.x,target.y)){c.x=target.x;c.y=target.y}}
 if(!c.moving)orientMilo(c);
}
function orientMilo(c){if(!c||reducedMotion||player.moving||c.moving)return;const dx=player.x-c.x,dy=player.y-c.y;if(Math.hypot(dx,dy)<65)c.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'}
function drawMilo(n){
 if(!miloAtlas)return;const row={down:0,left:1,right:2,up:3}[n.dir||'down'],f=n.moving?Math.floor((n.phase||0)*2)%8:reducedMotion?8:8+Math.floor(performance.now()/240)%8;
 const w=40,h=32,x=Math.round(n.x-w/2),y=Math.round(n.y-h+2);
 ctx.save();pacoClipActor(ctx,depthRegions,n.y,{left:x-10,right:x+w+10,top:y,bottom:n.y+32});ctx.imageSmoothingEnabled=false;const paint=c=>c.drawImage(miloAtlas,f*240,row*192,240,192,x,y,w,h);
  renderContactShadow(n.x,n.y,14,5,paint);if(debug||transition)paint(ctx);else PacoLighting.paintActor(ctx,worldLighting,campusFrame,n.x,n.y,graphicsQuality,paint);ctx.restore()
}
function drawAppleQuestEffects(){
 if(scene!=='campus'||run.library.song!==1||errand('apple')!==1||appleStage()>=2)return;
 const tree=treeStrikeSpot(),drop=questItems.find(n=>n.item==='apple'),apple=npcImages.quest_apple,hammer=npcImages.quest_hammer;if(tree.unplaced||!apple)return;
 const side=tree.x>=appleTrunk.x?1:-1,ax=appleTrunk.x+side*19,ay=411,age=hammerEffect?Math.max(0,performance.now()-hammerEffect.at):0;
 const impact=440,fallTime=760,fall=Math.max(0,Math.min(1,(age-impact)/fallTime)),bounce=Math.max(0,Math.min(1,(age-impact-fallTime)/330));
 const swing=hammerEffect&&!reducedMotion?Math.sin(Math.min(1,age/impact)*Math.PI)*3:0;
 const rebound=bounce<.65?15*Math.sin(Math.PI*bounce/.65):5*Math.sin(Math.PI*(bounce-.65)/.35);
 const x=ax+(drop.x-ax)*fall-side*6*Math.sin(fall*Math.PI)+swing;
 const y=ay+(drop.y-ay)*fall*fall-rebound;
 ctx.save();ctx.imageSmoothingEnabled=false;
 if(appleStage()===1&&!hammerEffect){const near=Math.hypot(player.x-tree.x,player.y-tree.y)<130;if(near){ctx.strokeStyle='#f9d47a';ctx.fillStyle='#e8b34b22';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(tree.x,tree.y,15,8,0,0,Math.PI*2);ctx.fill();ctx.stroke();for(const d of [-1,1]){ctx.beginPath();ctx.moveTo(tree.x+d*10,tree.y-4);ctx.lineTo(tree.x+d*5,tree.y);ctx.lineTo(tree.x+d*10,tree.y+4);ctx.stroke()}}}
 if(hammerEffect){
  const e=hammerEffect,handX=e.x+e.side*10,handY=e.y-31,targetX=appleTrunk.x+e.side*-5,targetY=appleTrunk.y-4;
  const aim=Math.atan2(targetX-handX,-(targetY-handY)),wind=Math.min(1,age/220),swing=Math.max(0,Math.min(1,(age-220)/220)),recover=Math.max(0,Math.min(1,(age-440)/360));
  const angle=age<220?aim-e.side*(.25+1.45*wind):age<440?aim-e.side*1.7*(1-swing*swing):aim+e.side*.35*Math.sin(recover*Math.PI);
  if(hammer&&age<850){ctx.save();ctx.translate(handX,handY);ctx.rotate(reducedMotion?aim:angle);const len=Math.min(58,Math.max(37,Math.hypot(targetX-handX,targetY-handY)+8));ctx.drawImage(hammer,-len*.34,-len,len*.68,len);ctx.restore()}
  if(age>=impact&&age<impact+420){const p=(age-impact)/420;ctx.globalAlpha=1-p;ctx.fillStyle='#fff0a0';for(let i=0;i<9;i++){const ang=i*Math.PI*2/9,r=5+p*22;ctx.fillRect(Math.round(targetX+Math.cos(ang)*r),Math.round(targetY+Math.sin(ang)*r),i%2?3:5,i%2?5:3)}ctx.globalAlpha=1}
  if(age>=impact&&age<impact+650&&!reducedMotion){const p=(age-impact)/650;for(let i=0;i<8;i++){const ang=i*2.4,dx=Math.cos(ang)*(7+30*p),dy=Math.sin(ang)*11+p*p*32;ctx.globalAlpha=1-p;ctx.fillStyle=i%2?'#b0c66c':'#658c4c';ctx.fillRect(Math.round(ax+dx),Math.round(ay-10+dy),4,3)}ctx.globalAlpha=1}
  if(fall>0){renderContactShadow(x,drop.y,5+fall*4-rebound*.18,2+fall)}
 }
 ctx.save();ctx.translate(Math.round(x),Math.round(y-9));if(hammerEffect&&!reducedMotion){
  ctx.rotate(side*(fall*Math.PI*2+.31*Math.sin(bounce*Math.PI*4)*(1-bounce)));
  const squash=.22*Math.max(0,1-Math.abs(age-impact-fallTime)/65);
  ctx.scale(1+squash,1-squash);
 }ctx.drawImage(apple,-11,-11,22,22);ctx.restore();
 ctx.restore();
}
function errand(id){return run.library.errands?.[id]??0}
function setErrand(id,value){run.library.errands??={cat:0,apple:0};run.library.errands[id]=value;saveGame()}
function firstScores(){return libraryProps.slice(0,2).every(q=>propState(q)===2)}
function carolerUnlocked(){return run.library.song>=1&&firstScores()&&errand('cat')===3&&errand('apple')===3}
function carolerScoreAvailable(){return carolerUnlocked()&&propState(libraryProps[2])<2}
function pianoAvailable(){return run.library.song===0?firstScores():run.library.song===1?carolerUnlocked()&&propState(libraryProps[2])===2:false}
const errandsInfo={cat:{owner:'Guía del campus',title:'El gato perdido',request:'Milo se escapó mientras preparábamos el concierto. Lo vieron subir por las escaleras de la biblioteca. Encuéntralo y tráelo de vuelta; entonces avisaré al cantante.',hint:'Entra en la biblioteca y sube por la escalera derecha. Busca a Milo en el rincón de lectura del piso 2.',accept:'Buscar a Milo',deliver:'Devolver a Milo',done:'¡Milo está a salvo! Avisaré al cantante.'},apple:{owner:'Bibliotecaria',title:'Una manzana para el coro',request:'El cantante ensayó toda la mañana. Necesita una manzana para descansar la voz. Hay un manzano al oeste del campus. Primero entra al taller y pide a Camilo un mazo de madera; colócate junto al tronco y golpéalo suavemente para que caiga una manzana y tráemela.',hint:'Entra al taller y habla con Camilo para pedirle el mazo.',accept:'Buscar la manzana',deliver:'Entregar manzana',done:'¡Perfecto! Le avisaré al cantante que puede venir.'}};
function questOffer(id,n){
 const q=errandsInfo[id],state=errand(id),choices=[];
 if(state===0)choices.push([q.accept,()=>{setErrand(id,1);logDialog(q.title,errandHint(id),[['Empezar búsqueda',()=>dlg.close()]])}]);
 if(state===2)choices.push([q.deliver,()=>{if(errand(id)!==2)return;setErrand(id,3);logDialog('¡Encargo completado!',q.done+(carolerUnlocked()?'\n\n¡El cantante acaba de llegar a la biblioteca! Búscalo junto al piano.':'\n\n'+libraryClue()),[['Continuar',()=>dlg.close()]])}]);
 if(id==='cat')choices.push(['Consultar desafío EI',hubNpc]);else choices.push(['Ver partituras',libraryNotebook]);
 logDialog(q.owner+' · '+q.title,state===0?q.request:state===1?errandHint(id):state===2?(id==='cat'?'¡Milo! Qué alegría verte. ¿Me lo devuelves?':'¡Encontraste la manzana! ¿Me la entregas?'):q.done,choices);
 if(n){const im=document.getElementById('npcPortrait');im.src=npcAssets[n.id];im.hidden=false}
}
function questPickup(n){
 if(!questVisible(n))return;
 const cat=n.item==='cat',q=errandsInfo[n.item];
 logDialog(cat?'¡Encontraste a Milo!':'¡Una manzana roja!',cat?'Milo se acerca con curiosidad. Llámalo para que te acompañe hasta el guía.':'La manzana cayó al suelo. Recógela y llévala a la bibliotecaria.',[[cat?'Llamar a Milo':'Recoger manzana',()=>{if(!questVisible(n))return;setErrand(n.item,2);logDialog(cat?'Milo te acompaña':'Manzana en la mochila','Regresa con '+q.owner+'.',[['Continuar',()=>dlg.close()]]);beginItemReveal(npcImages[n.id],cat?'cat':'collect')}]]);
 const im=document.getElementById('npcPortrait');im.src=npcAssets[n.id];im.hidden=false;
}
function libraryClue(){
 return musicStep()?.action||'Tu medalla musical ya está en la colección.';
}
function libraryNearProp(z){return true}
function libraryZoneLabel(z){const p=libraryProps.find(p=>p.zone===z.id);if(!p)return {...z,label:z.id==='piano'&&pianoAvailable()?'Piano · tocar villancicos':z.label};return {...z,label:!run.library.guide?'Examinar '+p.title.toLowerCase():propState(p)===1?'Recoger partitura':propState(p)===2?'Consultar partitura':p.title+' · investigar'}}
function libraryGuide(n){if(run.library.song===1&&errand('apple')<3)return questOffer('apple',n||npcList.find(q=>q.id==='librarian'));const body=run.library.music?'¡La Navidad volvió! Gracias, PACO.':run.library.guide?libraryClue():'Las partituras desaparecieron. Dos están en la biblioteca; la tercera se desbloqueará más adelante. Examina los libros sobre la mesa, el banquito de recepción. Con esas dos hojas podrás tocar Noche de paz. El resto del concierto es un secreto que descubrirás después.';logDialog('Bibliotecaria · Las notas de la Navidad',body,[[run.library.guide?'Seguir buscando':'Aceptar misión',()=>{run.library.guide=true;startMission('library');saveGame();dlg.close()}],['Ver partituras encontradas',libraryNotebook]]);if(n){const im=document.getElementById('npcPortrait');im.src=npcAssets[n.id];im.hidden=false}}
function libraryNotebook(){PacoSound.foley('page');const found=libraryProps.filter(p=>propState(p)===2);logDialog('Cuaderno de partituras · '+found.length+'/3',(found.length?found.map(p=>p.paper+'\n'+(p.id==='box'?carols[1].notes:p.id==='books'?carols[0].notes.slice(0,pianoManualCount(carols[0])):carols[0].notes.slice(pianoManualCount(carols[0]))).map(n=>noteNames[n]).join(' – ')).join('\n\n'):'Todavía no tienes partituras.')+'\n\nPista: '+libraryClue(),[['Continuar explorando',()=>dlg.close()],...(pianoAvailable()&&scene==='library'&&zone()?.id==='piano'?[['Volver al piano',()=>libraryChallenge({id:'piano'})]]:[])])}
// Close-up inspection uses the existing prop atlas, never replacement art.
function inspectLibraryProp(p){
 if(!libraryPropAtlas||p.kind==='npc')return;
 const box=wsNode('figure','mission-inspection'),preview=document.createElement('canvas');
 preview.width=360;preview.height=180;preview.setAttribute('role','img');
 preview.setAttribute('aria-label',p.title+(propState(p)===1?' con partitura descubierta':' antes de moverlo'));
 const c=preview.getContext('2d'),g=c.createLinearGradient(0,0,360,180);g.addColorStop(0,'#142b43');g.addColorStop(1,'#0b192b');c.fillStyle=g;c.fillRect(0,0,360,180);
 c.fillStyle='#ad8355';c.fillRect(0,145,360,35);c.fillStyle='#dfbd85';c.fillRect(0,144,360,3);
 c.imageSmoothingEnabled=false;
 if(propState(p)===1)librarySprite(c,'score',0,126,143,88);
 librarySprite(c,p.kind,propState(p)===1?11:0,propState(p)===1?233:180,143,135);
 const cap=wsNode('figcaption','mission-inspection-caption',propState(p)===1?'HALLAZGO · Hoja visible. Recógela para guardarla.':'INSPECCIÓN · Observa el objeto y elige cómo moverlo.');
 box.append(preview,cap);document.getElementById('missionBody').after(box);
}
function libraryChallenge(z){
 if(!run.library.guide&&!run.library.music)return libraryGuide();
 startMission('library');
 if(z.id==='recepcion'){animateLibraryStation(z.id);return libraryGuide();}
 if(z.id==='piano'){if(run.library.music)return logDialog('Piano de la biblioteca','¡Concierto completado! La Navidad llegó.',[['Ver partituras',libraryNotebook]]);if(!pianoAvailable())return logDialog('Piano de la biblioteca',libraryClue(),[['Ver partituras',libraryNotebook]]);showMission(z);openConcertPiano();return}
 const p=libraryProps.find(p=>p.zone===z.id&&p.scene===scene);if(!p)return;
 if(propState(p)===2)return libraryNotebook();
 if(propState(p)===1){logDialog('¡Partitura al descubierto!','La hoja estaba oculta '+(p.kind==='books'?'entre los libros.':'debajo del banquito.')+' Recógela para guardarla en el cuaderno y desbloquear la siguiente pista.',[['Recoger partitura',()=>collectScore(p)],['Seguir explorando',()=>dlg.close()]]);inspectLibraryProp(p);return;}
 logDialog(p.title,p.kind==='books'?'Una esquina de papel sobresale entre los libros de la mesa.':'Algo parece estar debajo del asiento.',[[p.action,()=>{if(p.kind==='bench'&&Math.abs(player.x-(p.x+p.dx))<17+P.radius&&Math.abs(player.y-p.y)<8+P.radius)return logDialog('Deja espacio al objeto','Colócate a un lado para moverlo sin bloquear tu paso.');run.library.search[p.id]=1;PacoSound.foley(p.kind==='books'?'book':'wood');propMotion.set(run.id+p.id,performance.now());saveGame();dlg.close();message.textContent='¡Algo apareció! Acércate y recoge la partitura.'}],['Ver pista',()=>musicHelp(musicStep()||{action:libraryClue(),title:p.title,target:p.zone,scene})]]);inspectLibraryProp(p);
}
function carolerSpeak(n){
 const p=libraryProps[2];
 if(propState(p)===2)return logDialog(n.name,'¡Que suene la Navidad, PACO! La partitura está en tu cuaderno.',[['Ver partituras',libraryNotebook]]);
 if(!carolerScoreAvailable())return logDialog(n.name,'Todavía no estoy listo para el concierto. Consulta tu diario.');
 logDialog(n.name,'¡PACO! El guía y la bibliotecaria me contaron lo que hiciste. Gracias por ayudarles. Aquí tienes la última partitura. ¡Vamos al piano a terminar el concierto!',[['Pedir la partitura',()=>collectScore(p)]]);
 const im=document.getElementById('npcPortrait');im.src=npcAssets.caroler;im.hidden=false;
}
function collectScore(p){
 if(propState(p)===2)return libraryNotebook();
 run.library.search[p.id]=2;run.library.fragments=true;run.library.reading=libraryProps.every(q=>propState(q)===2);
 const count=libraryProps.filter(q=>propState(q)===2).length;
 logDialog('¡Partitura encontrada! · '+count+'/3',p.paper+'\n\n'+(count===3?'¡Colección completa! Regresa al piano.':count===2?'¡Toca Noche de paz en el piano!':musicStep()?.action||'Continúa la búsqueda.'),[['Continuar explorando',()=>dlg.close()],['Ver partituras',libraryNotebook]]);
 beginItemReveal();
 saveGame();
}
function beginItemReveal(art=null,sound='collect',compact=false){
 scoreReveal={at:performance.now(),scene,x:player.x,y:player.y,art,compact};
 if(!compact)dlg.classList.add('score-acquired');player.dir='down';player.moving=false;player.phase=0;releaseMovement();PacoSound.emit(sound);
}
function drawScoreReveal(){
 if(!scoreReveal||!dlg.open||scoreReveal.scene!==scene||(!scoreArt&&!scoreReveal.art))return;
 const elapsed=Math.max(0,(performance.now()-scoreReveal.at)/1000);if(scoreReveal.compact&&elapsed>1.7)return;const p=reducedMotion?1:Math.min(1,elapsed/.65),ease=1-(1-p)**3;
 const x=scoreReveal.x,y=scoreReveal.y-map.player.height-10-31*ease+(reducedMotion?0:Math.sin(elapsed*3)*2);
 const art=scoreReveal.art||scoreArt,w=34+25*ease,h=w*art.height/Math.max(1,art.width);
 ctx.save();ctx.imageSmoothingEnabled=false;
 const glow=ctx.createRadialGradient(x,y-h/2,3,x,y-h/2,54);glow.addColorStop(0,'#ffe9a88c');glow.addColorStop(1,'#ffe9a800');ctx.fillStyle=glow;ctx.fillRect(x-56,y-h/2-56,112,112);
 for(let i=0;i<8;i++){const a=i*Math.PI/4+(reducedMotion?0:elapsed*.7),r=25+12*ease,px=x+Math.cos(a)*r,py=y-h/2+Math.sin(a)*r;ctx.fillStyle=i%2?'#fff8d2':'#ffc45b';ctx.fillRect(Math.round(px)-1,Math.round(py)-4,2,8);ctx.fillRect(Math.round(px)-4,Math.round(py)-1,8,2)}
 if(graphicsQuality!=='eco'){ctx.globalCompositeOperation='screen';for(let i=0;i<12;i++){const a=i*Math.PI/6+(reducedMotion?0:elapsed*.4),r=36+ease*16,px=x+Math.cos(a)*r,py=y-h/2+Math.sin(a)*r;ctx.globalAlpha=.25+.35*Math.sin(elapsed*2+i)**2;ctx.fillStyle='#ffdc8a';ctx.fillRect(Math.round(px),Math.round(py),2,2)}ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';}
 if(scoreReveal.art)ctx.drawImage(art,Math.round(x-w/2),Math.round(y-h),w,h);else librarySprite(ctx,'score',reducedMotion?0:Math.floor(elapsed*12)%12,x,y,w);ctx.restore();
}
function drawScoreOnSurface(p){const elapsed=performance.now()-(propMotion.get(run.id+p.id)??-10000),q=propProgress(p);if(q<.22)return;const frame=reducedMotion||elapsed>libraryMotionDuration?0:Math.min(11,Math.floor(q*12));ctx.save();ctx.translate(p.x,p.y+1);ctx.rotate(-.10);ctx.scale(1,p.kind==='books'?.72:.85);ctx.globalAlpha=Math.min(1,(q-.22)*3);librarySprite(ctx,'score',frame,0,0,38);ctx.restore()}
function drawLibraryProp(p,pos){
 const x=Math.round(pos.x),y=Math.round(pos.y),state=propState(p);
 if(p.kind==='npc')return;
 ctx.save();ctx.imageSmoothingEnabled=false;
 // A tabletop sprite is in front of its own supporting furniture, not clipped by it.
 if(p.kind==='bench')pacoClipActor(ctx,depthRegions,y,{left:Math.min(x-25,p.x-14),right:Math.max(x+25,p.x+14),top:y-43,bottom:y+4});
 if(state===1)drawScoreOnSurface(p);
 if(libraryPropAtlas){
  renderContactShadow(x,y-1,20,p.kind==='books'?3:5);
  const w=p.kind==='books'?46:43;
  librarySprite(ctx,p.kind,propFrame(p),x,y,w);
 }
 ctx.restore();
}
function drawInteractionFocus(){if(activeZone?.explore||activeZone?.id==="library_balcony"||debug||transition||dlg.open||pauseDialog.open||!activeZone)return;const z=activeZone,a=z.npc?actorApproach(z.npc):objectApproach(z);if(!a)return;const t=reducedMotion?0:performance.now()/1000,pulse=.65+.23*Math.sin(t*3);ctx.save();
 if(worldLighting)pacoClipActor(ctx,depthRegions,a.y,{left:a.x-18,right:a.x+18,top:a.y-7,bottom:a.y+7});
 PacoKraft.anchor(ctx,a.x,a.y,'guide',t*3);ctx.restore()}
function drawLibraryMarkers(){
 if(!run.library.guide||transition)return;
 const z=activeZone,p=libraryProps.find(p=>p.scene===scene&&p.zone===z?.id&&propState(p)<2);
 if(!p)return;
 const pos=propPosition(p),x=propState(p)===1?p.x:pos.x,y=propState(p)===1?p.y-21:pos.y-(p.kind==='books'?36:p.kind==='bench'?44:25);
 // A small diegetic glint only when PACO can interact; no opaque label over scenery.
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.strokeStyle='#5b4227';ctx.fillStyle='#fff0ad';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(2,0);ctx.lineTo(0,5);ctx.lineTo(-2,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}

function checkLibrary(){if(run.library.music&&run.library.reading&&run.missions.library.end===null){finishMission('library');finishStory('library')}}
let pianoPlayback=null,pianoSheetCells=[],concertMaster=null,concertRoom=null,concertVoices=new Set();
const concertHz=[261.63,293.66,329.63,349.23,392,440,493.88,523.25,587.33,659.25,698.46];
function pianoManualCount(c){return c.manual}
function pianoPlaying(){return !!pianoPlayback}
function resetPianoUI(){document.getElementById('concertStatus').hidden=true;stopConcert();pianoPlayback=null;pianoSheetCells=[];dlg.classList.remove('piano-mode');const panel=document.getElementById('pianoSheetPanel');if(panel)panel.hidden=true;for(const key of document.getElementById('pianoKeys').children){key.disabled=false;key.classList.remove('piano-active','piano-next')}}
function openConcertPiano(){
 const c=carols[run.library.song],half=pianoManualCount(c),panel=document.getElementById('pianoSheetPanel'),sheets=document.getElementById('pianoSheets');
 dlg.classList.add('piano-mode');panel.hidden=false;document.getElementById('concertStatus').hidden=false;document.getElementById('concertMeter').textContent=run.library.song===0?'6/8':'4/4';document.getElementById('concertMode').textContent='Interpretación manual';document.getElementById('missionTitle').textContent=c.name+' · Piano de la biblioteca';
 document.getElementById('missionBody').textContent=carolPrompt();sheets.replaceChildren();pianoSheetCells=[];
 document.getElementById('pianoSheetCount').textContent=(run.library.song===0?'Partituras I y II · 6/8':'Partitura III · 4/4');
 for(const [label,start,end] of [['I · Tu interpretación',0,half],['II · Interpretación automática',half,c.notes.length]]){
  const section=document.createElement('section'),title=document.createElement('h4'),grid=document.createElement('div');section.className='piano-phrase';title.textContent=label;grid.className='piano-note-grid';section.append(title,grid);
  for(let i=start;i<end;i++){const note=document.createElement('span');note.className='piano-note';const pitch=document.createElement('span'),duration=document.createElement('small');pitch.textContent=noteNames[c.notes[i]];duration.textContent=c.beats[i]+'×';duration.setAttribute('aria-hidden','true');note.append(pitch,duration);note.title='Duración: '+c.beats[i]+' unidades rítmicas';note.setAttribute('aria-label','Nota '+(i+1)+': '+noteNames[c.notes[i]]);grid.append(note);pianoSheetCells.push(note)}
  sheets.append(section)
 }
 const match=c.notes.slice(0,half);let count=0;while(count<match.length&&run.library.notes[count]===match[count])count++;run.library.notes=match.slice(0,count);updatePianoSheet(count);
 if(count>=half)startPianoPlayback()
}
function updatePianoSheet(index,active=-1){
 const c=carols[run.library.song];if(!c)return;
 const half=pianoManualCount(c),auto=pianoPlaying(),next=auto?-1:c.notes[index];document.getElementById('concertMode').textContent=auto?'Concierto automático':'Tu interpretación';document.getElementById('concertStatus').classList.toggle('is-playing',auto);
 for(let i=0;i<pianoSheetCells.length;i++){const cell=pianoSheetCells[i];cell.classList.toggle('done',i<index);cell.classList.toggle('current',auto?i===active:i===index&&i<half);cell.classList.toggle('automatic',i>=half);if(auto&&i===active&&cell.closest('#pianoSheetPanel').scrollHeight>cell.closest('#pianoSheetPanel').clientHeight){const panel=cell.closest('#pianoSheetPanel'),a=cell.getBoundingClientRect(),b=panel.getBoundingClientRect();if(a.bottom>b.bottom-8||a.top<b.top+8)panel.scrollTop+=a.top-b.top-panel.clientHeight*.5}if(auto?i===active:i===index&&i<half)cell.setAttribute('aria-current','step');else cell.removeAttribute('aria-current')}
 const keys=document.getElementById('pianoKeys').children;
 for(let i=0;i<keys.length;i++){keys[i].disabled=auto;keys[i].classList.toggle('piano-active',active>=0&&i===c.notes[active]);keys[i].classList.toggle('piano-next',!auto&&i===next)}
 const progress=document.getElementById('pianoProgress');progress.max=c.notes.length;progress.value=index;document.getElementById('pianoProgressLabel').textContent=auto?'Interpretación automática · '+index+'/'+c.notes.length:'Tu interpretación · '+Math.min(index,half)+'/'+half;
}
// A small original concert-piano synthesizer: pitched partials with separate decay,
// stereo room tail and a compressor. No recordings or network dependencies.
function concertAudio(){
 if(!soundOn)return null;
 try{
  audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});
  if(concertMaster&&concertMaster.context===audio)return audio;
  concertMaster=audio.createGain();concertMaster.gain.value=.72;
  const limiter=audio.createDynamicsCompressor();limiter.threshold.value=-18;limiter.knee.value=18;limiter.ratio.value=5;limiter.attack.value=.005;limiter.release.value=.22;
  concertMaster.connect(limiter);limiter.connect(audio.destination);
  concertRoom=audio.createConvolver();const impulse=audio.createBuffer(2,Math.floor(audio.sampleRate*1.15),audio.sampleRate);
  let seed=13691;for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<data.length;i++){seed=(1664525*seed+1013904223)>>>0;data[i]=(seed/4294967296*2-1)*Math.pow(1-i/data.length,3.4)*.4}}
  concertRoom.buffer=impulse;const wet=audio.createGain();wet.gain.value=.17;concertMaster.connect(concertRoom);concertRoom.connect(wet);wet.connect(limiter);return audio
 }catch(e){return null}
}
function concertTone(ac,hz,at,length,velocity,bus,pan=0){
 if(!ac||!Number.isFinite(hz)||hz<=0)return;
 const release=Math.min(.45,Math.max(.12,length*.3)),end=at+length+release;
 const voice=ac.createGain();voice.gain.value=1;let output=voice;
 if(ac.createStereoPanner){const stereo=ac.createStereoPanner();stereo.pan.value=pan;voice.connect(stereo);output=stereo}
 output.connect(bus);const record={voice,osc:[],output};concertVoices.add(record);
 // The high partials decay quickly; a mellow fundamental remains.
 for(const [ratio,amp,decay] of [[1,.76,1],[2.001,.17,.45],[3.006,.06,.23],[4.012,.024,.12]]){
  const osc=ac.createOscillator(),gain=ac.createGain();osc.type='sine';osc.frequency.value=hz*ratio;
  const peak=Math.max(.0002,velocity*amp),attack=ratio===1?.013:.006,sustain=Math.max(.00012,peak*.24*decay),hold=at+Math.max(attack+.025,length*decay);
  gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(peak,at+attack);gain.gain.exponentialRampToValueAtTime(sustain,hold);gain.gain.exponentialRampToValueAtTime(.0001,end);
  osc.connect(gain);gain.connect(voice);record.osc.push(osc);osc.start(at);osc.stop(end+.015)
 }
 record.osc[0].onended=()=>{concertVoices.delete(record);try{voice.disconnect();if(output!==voice)output.disconnect()}catch(e){}};
}
function stopConcert(){
 if(!concertMaster)return;
 for(const v of concertVoices){try{v.voice.gain.cancelScheduledValues(audio.currentTime);v.voice.gain.setTargetAtTime(.0001,audio.currentTime,.018);for(const o of v.osc)o.stop(audio.currentTime+.07)}catch(e){}}
 concertVoices.clear()
}
function playConcertKey(i){
 if(pianoPlayback)return;libraryNoteMotion={key:i,at:performance.now()};const ac=concertAudio();if(!ac)return;
 concertTone(ac,concertHz[i],ac.currentTime+.008,.36,.105,concertMaster,(i-5)*.022)
}
const concertChords={C:[48,55,60,64],F:[41,48,53,57],G7:[43,50,53,59]};
const midiHz=n=>440*2**((n-69)/12);
function concertTimeline(c,start){
 let offset=0;const events=[];
 for(let i=start;i<c.notes.length;i++){const last=i===c.notes.length-1,seconds=c.beats[i]*c.unit*(last?1.28:1);events.push({index:i,offset,length:seconds,chord:c.harmony[i]});offset+=seconds}
 return {events,duration:offset+.65}
}
function startPianoPlayback(){
 const c=carols[run.library.song],half=pianoManualCount(c);if(pianoPlayback||!dlg.open||!dlg.classList.contains('piano-mode')||run.library.notes.length<half)return;
 stopConcert();const ac=concertAudio(),timeline=concertTimeline(c,half),lead=.38,at=ac?ac.currentTime+lead:0;
 pianoPlayback={song:run.library.song,timeline,started:performance.now()+lead*1000,at,ac,shown:-1};
 if(ac){
  for(const e of timeline.events){const i=e.index,when=at+e.offset,accent=i===half||c.harmony[i-1]!==e.chord,vel=(accent?.117:.091)*(1+.06*Math.sin(i*1.7));
   concertTone(ac,concertHz[c.notes[i]],when,e.length*.92,vel,concertMaster,.12);
  }
  // Arpeggiated left hand: a gentle rocking 6/8 pattern or a light 4/4 pulse.
  let prev='',next=0;const pulse=run.library.song===0?c.unit*3:c.unit;
  for(const e of timeline.events){
   const changed=e.chord!==prev;if(changed){next=e.offset;prev=e.chord}
   const chord=concertChords[e.chord];
   while(next<e.offset+e.length-.018){const slot=Math.round(next/pulse)%4,n=slot===0?chord[0]:chord[1+((slot-1)%3)];concertTone(ac,midiHz(n),at+next,pulse*.83,slot===0?.048:.031,concertMaster,-.22);next+=pulse}
  }
  const finish=timeline.events[timeline.events.length-1];for(const n of concertChords.C.slice(1))concertTone(ac,midiHz(n),at+finish.offset,finish.length*.92,.025,concertMaster,-.15)
 }
 document.getElementById('missionBody').textContent='¡Melodía reconocida! Escucha el concierto con acompañamiento de piano.';
 updatePianoSheet(half);saveGame()
}
function updatePianoPlayback(t){
 const p=pianoPlayback;if(!p)return;if(!dlg.open||scene!=='library'||run.library.song!==p.song){resetPianoUI();return}
 const elapsed=p.ac&&p.ac.state==='running'?p.ac.currentTime-p.at:(t-p.started)/1000;
 if(elapsed<0)return;
 const events=p.timeline.events;let idx=p.shown;while(idx+1<events.length&&events[idx+1].offset<=elapsed)idx++;
 if(idx!==p.shown){p.shown=idx;const i=events[idx].index;libraryNoteMotion={key:carols[p.song].notes[i],at:performance.now()};updatePianoSheet(i+1,i)}
 if(elapsed<p.timeline.duration)return;
 resetPianoUI();run.library.song++;run.library.notes=[];
 if(run.library.song===2){run.library.music=true;checkLibrary()}else firstCarolCompleted();
 saveGame()
}
Array.from(document.getElementById('pianoKeys').children).forEach((b,i)=>b.addEventListener('click',()=>{if(scene!=='library'||run.library.music||!pianoAvailable()||pianoPlaying()||document.getElementById('pianoKeys').hidden||!dlg.classList.contains('piano-mode'))return;const c=carols[run.library.song],half=pianoManualCount(c),a=run.library.notes;if(a.length>=half){startPianoPlayback();return}const correct=i===c.notes[a.length];if(correct)a.push(i);document.getElementById('missionBody').textContent=(correct?'':'Esa nota no coincide. Conservas tu avance. ')+carolPrompt();updatePianoSheet(a.length);saveGame();if(a.length===half)startPianoPlayback()}));
// Fixed decoration coordinates follow the existing architecture. Snow is a screen-space overlay.
// Original generated transparent PNGs. Crop source padding and cache scaled day/night sprites once.
const christmasSources={
 long:['garland-long.png',21,123,2131,489,440],
 topper:['garland-topper.png',142,201,1490,452,300],
 tree:['tree.png',36,90,939,1304,240],
 chest:['chest.png',137,58,983,1094,128],
 sheet:['sheet-music.png',163,93,928,1067,128],
 gifts:['gifts.png',13,107,1229,1003,160],
 wreath:['wreath.png',66,49,1123,1105,128]
};
const christmasArt={};
async function prepareChristmas(){await Promise.all(Object.entries(christmasSources).map(async ([id,[file,sx,sy,sw,sh,w]])=>{try{const im=await load('./assets/christmas/'+file),h=Math.max(1,Math.round(w*sh/sw));const make=dark=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';if(dark)g.filter='brightness(0.56) saturate(0.7)';g.drawImage(im,sx,sy,sw,sh,0,0,w,h);return c};christmasArt[id]={on:make(false),off:make(true)}}catch(e){console.warn('Christmas asset unavailable',id)}}))}
function drawChristmas(id,x,y,width,on){const a=christmasArt[id];if(!a)return;const im=on?a.on:a.off,h=width*im.height/im.width;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(im,Math.round(x-width/2),Math.round(y-h),Math.round(width),Math.round(h));ctx.restore()}
const christmasMounted={
 library:[],
 workshop:[['long',704,52,239]],
 office1:[['topper',370,118,156]],office2:[['topper',708,343,130]],office3:[['topper',708,350,130]],
 hub:[['long',287,75,155],['long',1120,75,155],['wreath',704,867,45]]
};
function christmasLit(){return run.library.song>=1||run.missions.library.end!==null}
function storyWorld(){const on=christmasLit(),joy=run.missions.workshop.end!==null||run.missions.office.end!==null,t=reducedMotion?0:performance.now()/1000;ctx.save();if(on)for(const [id,x,y,w] of christmasMounted[scene]||[])drawChristmas(id,x,y,w,on);if(joy){for(const n of sceneNPCs()){if(scene==='workshop'&&!log.done||scene.startsWith('office')&&!office.done)continue;ctx.globalAlpha=1;ctx.fillStyle='#f9d878';const x=n.x,y=n.y-n.height-22;ctx.fillRect(x-2,y-5,4,10);ctx.fillRect(x-5,y-2,10,4)}}ctx.restore()}


// Pixel-art overlays stay separate from the background for state-driven rewards.
const revealed=new Map();
const rewardImages={};
const rewardTitles={library:'Maestría musical',workshop:'Maestría logística',office:'Maestría documental',grand:'Gran premio de excelencia'};
const rewardDescriptions={library:'Recuperaste las partituras y devolviste la música al campus.',workshop:'Localizaste, verificaste y despachaste el pedido completo.',office:'Levantaste, verificaste, diseñaste y aprobaste un procedimiento.',grand:'Completaste las tres misiones del Campus EI.'};
function renderContactShadow(x,y,rx,ry,paint){
 PacoLighting.actorShadow(ctx,worldLighting,x,y,rx,ry,graphicsQuality,campusFrame,transition?null:paint,depthRegions);
}
const awardSource=id=>'assets/award-'+id+'.webp';
const awardGlow={library:'#6dcaff',workshop:'#4affe0',office:'#ff9367',grand:'#ffda69'};
function drawReward(x,y,kind){
 const im=rewardImages[kind];if(!im)return;
 const now=performance.now()/1000,grand=kind==='grand',color=awardGlow[kind];
 const claimed=grand?run.grandClaimed:run.missions[kind].claimed;
 const key=kind+(claimed?'_earned':'_ready');
 if(!revealed.has(key))revealed.set(key,now);
 const age=now-revealed.get(key),phase=reducedMotion?1:Math.min(1,age/.72);
 const reveal=1-Math.pow(1-phase,3),size=Math.round((grand?148:110)*(.72+.28*reveal));
 const bob=reducedMotion?0:Math.sin(now*2.25+x*.03)*3;
 const cy=Math.round(y-size*.48+bob+20*(1-reveal));
 ctx.save();
 renderContactShadow(x,y+4,size*.38,7,c=>{c.globalAlpha=reveal;c.drawImage(im,Math.round(x-size/2),Math.round(cy-size/2),size,size)});
 const glow=ctx.createRadialGradient(x,cy,0,x,cy,size*.82);
 glow.addColorStop(0,color+'ba');glow.addColorStop(.54,color+'44');glow.addColorStop(1,color+'00');
 ctx.globalCompositeOperation='screen';ctx.fillStyle=glow;
 ctx.fillRect(x-size,cy-size,size*2,size*2);
 ctx.globalCompositeOperation='source-over';ctx.globalAlpha=reveal;
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(im,Math.round(x-size/2),Math.round(cy-size/2),size,size);
 if(!reducedMotion&&graphicsQuality!=='eco'){
  // Keep the center clear, with a short burst on unlock and quieter glints on display.
  const burst=age<1.2,count=burst?14:claimed?4:7;
  for(let i=0;i<count;i++){
   const a=now*.48+i*2*Math.PI/count,r=size*(burst ? .38+phase*.32 : .52);
   const px=Math.round(x+Math.cos(a)*r),py=Math.round(cy+Math.sin(a)*r);
   const pulse=Math.sin(now*2.1+i*4+x)**4,s=Math.round(2+3*pulse);
   ctx.globalAlpha=burst?1-phase*.6:.16+.78*pulse;ctx.fillStyle=i%2?'#fff8cd':color;
   ctx.fillRect(px-1,py-s,2,s*2);ctx.fillRect(px-s,py-1,s*2,2);
  }
 }
 ctx.restore();
}
function showPremiumReward(id){const hero=document.createElement('section');hero.className='premium-reward';hero.dataset.reward=id;const halo=document.createElement('div');halo.className='premium-reward-halo';const im=document.createElement('img');im.src=awardSource(id);im.alt=rewardTitles[id];const content=document.createElement('div');content.className='premium-reward-caption';const label=document.createElement('small');label.textContent=id==='grand'?'GRAN PREMIO · 3/3 MISIONES':'MEDALLA DE AVENTURA';const title=document.createElement('strong');title.textContent=rewardTitles[id];const desc=document.createElement('p');desc.textContent=rewardDescriptions[id];content.append(label,title,desc);hero.append(halo,im,content);document.getElementById('missionBody').before(hero);dlg.classList.add('premium-reward-dialog');playRewardFanfare()}
function playRewardFanfare(){PacoSound.emit('mission')}
let vignetteCache=null;function drawFinalAtmosphere(){if(debug||transition||scene!=='campus'||completeCount()!==3||graphicsQuality==='eco')return;const w=canvas.width,h=canvas.height,t=reducedMotion?0:performance.now()/1000;ctx.save();const gold=ctx.createRadialGradient(w*.5,h*.04,0,w*.5,h*.04,Math.max(w,h)*.73);gold.addColorStop(0,'rgba(255,210,121,.12)');gold.addColorStop(1,'rgba(255,210,121,0)');ctx.fillStyle=gold;ctx.fillRect(0,0,w,h);if(!reducedMotion){for(let i=0;i<22;i++){const x=((i*137.31+t*(3+i%3))%w+w)%w,y=((i*83.71-t*(7+i%4))%h+h)%h;ctx.globalAlpha=.24+.35*Math.sin(t*1.6+i)**2;ctx.fillStyle=i%2?'#ffdfa1':'#fff5d4';const r=i%3===0?2:1;ctx.fillRect(x-r,y-r,r*2,r*2)}}ctx.restore()}
function drawPremiumVignette(){
 if(debug||graphicsQuality==='eco')return;
 // Cache only the soft shading, never the pixel art. Bound memory at 4K/8K.
 const ratio=Math.min(1,2048/Math.max(canvas.width,canvas.height));
 const w=Math.round(canvas.width*ratio),h=Math.round(canvas.height*ratio);
 if(!vignetteCache||vignetteCache.width!==w||vignetteCache.height!==h){
  const layer=document.createElement('canvas');layer.width=w;layer.height=h;
  const g=layer.getContext('2d'),cx=w/2,cy=h/2;
  const shade=g.createRadialGradient(cx,cy,Math.min(w,h)*.28,cx,cy,Math.hypot(cx,cy));
  shade.addColorStop(0,'rgba(8,20,34,0)');shade.addColorStop(.72,'rgba(8,20,34,.025)');shade.addColorStop(1,'rgba(8,20,34,.19)');
  g.fillStyle=shade;g.fillRect(0,0,w,h);vignetteCache=layer;
 }
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(vignetteCache,0,0,canvas.width,canvas.height);ctx.restore();
}

function drawCoordinator(){// a deliberately separate, small pixel-art NPC behind reception
ctx.save();ctx.translate(704,230);ctx.scale(3,3);ctx.fillStyle='#202134';ctx.fillRect(-7,-14,14,13);ctx.fillRect(-9,-10,18,8);ctx.fillStyle='#573523';ctx.fillRect(-6,-13,12,5);ctx.fillStyle='#efb07b';ctx.fillRect(-6,-8,12,8);ctx.fillRect(-8,-6,2,4);ctx.fillRect(6,-6,2,4);ctx.fillStyle='#272130';ctx.fillRect(-4,-6,2,2);ctx.fillRect(3,-6,2,2);ctx.fillStyle='#9b503b';ctx.fillRect(-2,-2,4,1);ctx.fillStyle='#263d63';ctx.fillRect(-8,0,16,6);ctx.fillStyle='#e9eef3';ctx.fillRect(-3,0,6,5);ctx.fillStyle='#f3be40';ctx.fillRect(-1,1,2,5);ctx.restore()}
// The floating medals and trophy share their pedestal's ground depth.
function sceneRenderables(){
 const actors=sceneNPCs().map(n=>({id:n.id,depth:n.y,draw:()=>drawNPC(n)}));actors.push(...PacoExplore.renderables());
 if(scene==='campus'&&!debug&&campusMotion.value!=='off'){
  for(const w of PacoLiving.visibleWildlife(campusFrame?.sky==='night',!!campusFrame?.winter))actors.push({id:'wild-'+w.id,depth:w.y,draw:()=>{
   if(!PacoLighting.actorVisible(ctx,w.x,w.y-w.z,40))return;
   ctx.save();pacoClipActor(ctx,depthRegions,w.y,{left:w.x-24,right:w.x+24,top:w.y-w.z-40,bottom:w.y+8},w.x);
   PacoLiving.drawWild(ctx,w,PacoEnvironment.effectQuality(graphicsQuality),campusFrame?.sky==='night',!!campusFrame?.winter,campusFrame?CampusWeather.lightAt(campusFrame,w.x,w.y):null);ctx.restore()
  }});
 }
 if(errand('cat')===2&&run.library.song===1&&miloFollower){const cat={...questItems[0],...miloFollower};actors.push({id:'companion_milo',depth:cat.y,draw:()=>drawMilo(cat)})}
 for(const p of libraryProps.filter(p=>p.scene===scene&&p.kind!=='npc')){const pos=propPosition(p);actors.push({id:'prop_'+p.id,depth:p.depth??pos.y,draw:()=>drawLibraryProp(p,pos)});}
 actors.push(...libraryStationRenderables());
 if(scene==='library'&&libraryNoteMotion)actors.push({id:'piano_note',depth:309,draw:drawLibraryNote});
 if(scene==='hub'){
  const rewards=[['library',256,278,'biblioteca'],['workshop',476,278,'taller'],['office',1052,278,'oficinas'],['grand',704,510,'premio_mayor']];
  for(const [id,x,y,region] of rewards){
   if(id==='grand'?completeCount()!==3:run.missions[id].end===null)continue;
   const depth=depthRegions.find(o=>o.id===region)?.depth??y;
   actors.push({id:'reward_'+id,depth,draw:()=>drawReward(x,y,id)});
  }
 }
 return actors.sort((a,b)=>a.depth-b.depth);
}
function drawHub(){
 ctx.save();
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillStyle='#fff2bb';ctx.font='bold 22px monospace';
 ctx.fillText(timeText(campaignTime()),266,511,118);
 ctx.font='bold 14px monospace';
 for(let i=0;i<3;i++){
  const row=rank[i],y=518+i*29;
  if(!row)continue;
  ctx.fillStyle='#fff5db';ctx.fillText(row.name.length>12?row.name.slice(0,11)+'…':row.name,1143,y,105);
  ctx.fillStyle='#ffe09a';ctx.fillText(timeText(row.ms),1237,y,74);
 }
 ctx.restore();
}
document.getElementById('hubTest').onclick=()=>{if(PACO_TEST_MODE)return testJump('hub');if(!ready||transition||dlg.open)return;run.practice=true;saveGame();canvas.focus();changeScene('campus');setPlayer(704,600,'up');beginTransition('hub')};


const SAVE_KEY=pacoStoragePrefix+'save';
function seedFinalPreview(){if(!pacoFinalPreview)return false;run=newRun();const at=now();run.started=at;run.finished=at;run.introSeen=true;run.practice=true;run.grandClaimed=true;for(const id of missionIds)run.missions[id]={start:at,end:at,claimed:true};Object.assign(run.library,{guide:true,search:{books:2,bench:2,box:2},song:2,music:true,reading:true,fragments:true,errands:{cat:3,apple:3},appleStage:2});Object.assign(log,newWorkshopLog(),{started:true,found:new Set(['camilo','diana','olga','recepcion','a01','a02','b02']),scanner:true,scans:Object.values(workshopStock).flat().map(r=>r.id),cargo:workshopUnits.slice(),packed:workshopUnits.slice(),sealed:true,label:true,loaded:true,reconciled:true,picked:true,done:true});const q=processTemplates[0];Object.assign(office,newOfficeLog(),{process:q.id,seed:30,started:true,interview:true,record:true,photos:[{id:'initial',station:q.station},{id:'final',station:q.photo2}],times:[],verified:true,order:q.steps.map((_,i)=>i),fields:Object.fromEntries(docFields(q).map(([k,,v])=>[k,v])),document:{code:'DOC-130',version:1,process:q.id},action:true,reviewed:true,done:true});office.times=docCase().minutes.map((m,i)=>({id:i?'final':'initial',seconds:m*60}));changeScene('campus');setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);saveGame();return true}
function previewFinale(){finalFeature('¡Las tres misiones están completas! Esta demostración no modifica tu partida ni cuenta para el ranking.')}
function leaveFinalPreview(){saveGame();if(window.parent!==window){window.parent.postMessage({type:'paco:normal'},location.origin)}else{const url=new URL(location.href);const hash=new URLSearchParams(url.hash.slice(1));hash.delete('final');url.hash=hash.toString();url.searchParams.delete('view');if(url.search===location.search)url.searchParams.set('view','normal');location.replace(url.href)}}let storageOK=true,lastSave=0,lastSnapshot='';const bool=(x)=>x===true;const timestamp=x=>Number.isFinite(x)&&x>=0?x:null;
function saveGame(){if(launchActive)return;if(PACO_TEST_MODE){lastSave=performance.now();return}if(!ready||transition)return;try{let snapshot={v:1,run,log:{...log,found:[...log.found]},office:{...office,visited:[...office.visited],found:[...office.found],extras:[...office.extras]},scene,player:{x:player.x,y:player.y,dir:player.dir},zoom,cameraVersion:11,soundOn,graphicsQuality,campusMotion:campusMotion.value,navigationMode:PacoClick.mode};let serialized=JSON.stringify(snapshot);if(serialized!==lastSnapshot){if(officialPaco&&!run.practice)window.parent.postMessage({type:'paco:save',snapshot},location.origin);try{localStorage.setItem(SAVE_KEY,serialized)}catch(e){if(!officialPaco)throw e}lastSnapshot=serialized}storageOK=true;lastSave=performance.now()}catch(e){storageOK=false;lastSave=performance.now()}}
function restoreNearbyPosition(p){
 // Older saves could place one foot inside a newly traced post or shelf.
 for(let r=2;r<=64;r+=2){
  for(let i=0;i<16;i++){
   const angle=i*Math.PI/8;
   const x=p.x+Math.cos(angle)*r,y=p.y+Math.sin(angle)*r;
   if(!isBlocked(x,y)){
    setPlayer(x,y,p.dir);
    return true;
   }
  }
 }
 return false;
}
function restoreGame(){if(PACO_TEST_MODE)return false;try{let raw=officialPaco?(officialPacoContext.snapshot?JSON.stringify(officialPacoContext.snapshot):null):localStorage.getItem(SAVE_KEY);if(!raw)return false;let v=JSON.parse(raw);if(v.v!==1||!v.run||!v.log||!v.office)throw Error('Partida no válida');let r=v.run;if(typeof r.id!=='string'||!r.missions||!r.library)throw Error('Partida no válida');let restored=newRun();restored.id=r.id;restored.name=PacoAvatar.validName(r.name);restored.avatar=PacoAvatar.clean(r.avatar);restored.playerVariant=PacoApprovedPlayer.clean(r.playerVariant);restored.practice=pacoFinalPreview||!pacoProfileScope||bool(r.practice);restored.started=timestamp(r.started);restored.finished=timestamp(r.finished);for(let id of missionIds){let m=r.missions[id];if(!m)throw Error('Misión no válida');let start=timestamp(m.start),end=timestamp(m.end);if(end!==null&&(start===null||end<start))throw Error('Tiempo no válido');restored.missions[id]={start,end,claimed:end!==null&&bool(m.claimed)}}restored.met=Array.isArray(r.met)?r.met.filter(id=>CampusPeople.has(id)):[];restored.introSeen=bool(r.introSeen);restored.exploration=PacoExplore.clean(r.exploration);restored.library={guide:bool(r.library.guide)||bool(r.library.music),search:Object.fromEntries(['books','bench','box'].map(k=>[k, bool(r.library.music)?2:[0,1,2].includes(r.library.search?.[k])?r.library.search[k]:0])),song:bool(r.library.music)?2:r.library.song===1?1:0,fragments:bool(r.library.fragments)||bool(r.library.reading),notes:Array.isArray(r.library.notes)?r.library.notes.filter(x=>Number.isInteger(x)&&x>=0&&x<=10).slice(0,48):[],music:bool(r.library.music),reading:bool(r.library.reading),appleStage:r.library.errands?.apple>=2||r.library.music?2:[0,1,2].includes(r.library.appleStage)?r.library.appleStage:0,errands:Object.fromEntries(['cat','apple'].map(k=>[k,bool(r.library.music)||r.library.search?.box===2?3:[0,1,2,3].includes(r.library.errands?.[k])?r.library.errands[k]:0]))};restored.grandClaimed=missionIds.every(id=>restored.missions[id].end!==null)&&bool(r.grandClaimed);run=restored;Object.assign(log,{started:bool(v.log.started),found:new Set(Array.isArray(v.log.found)?v.log.found.filter(x=>typeof x==='string'):[]),reconciled:bool(v.log.reconciled),picked:bool(v.log.picked),done:bool(v.log.done),scanner:v.log.scanner===undefined?Boolean(v.log.found?.includes('camilo')):bool(v.log.scanner),scans:Array.isArray(v.log.scans)?[...new Set(v.log.scans.filter(k=>Object.values(workshopStock).flat().some(r=>r.id===k)))]:[],cargo:Array.isArray(v.log.cargo)?[...new Set(v.log.cargo.filter(k=>workshopUnits.includes(k)))]:v.log.picked?workshopUnits.slice():[],packed:Array.isArray(v.log.packed)?[...new Set(v.log.packed.filter(k=>workshopUnits.includes(k)))]:v.log.picked?workshopUnits.slice():[],sealed:bool(v.log.sealed)||bool(v.log.done),label:bool(v.log.label)||bool(v.log.done),loaded:bool(v.log.loaded)||bool(v.log.done)});Object.assign(office,restoreOffice(v.office,restored.missions.office.end!==null));if(!office.process&&!office.done)run.missions.office.start=null;if(r.storyVersion!==15){if(run.missions.library.end===null){run.library={notes:[],song:0,music:false,reading:false,fragments:false,guide:false,search:{books:0,bench:0,box:0}};run.missions.library.start=null}if(run.missions.workshop.end===null){Object.assign(log,newWorkshopLog());run.missions.workshop.start=null}if(run.missions.office.end===null){Object.assign(office,newOfficeLog());run.missions.office.start=null}if(completeCount()===0)run.started=null}if(run.missions.library.end===null&&!r.library.search){run.library={notes:[],song:0,music:false,reading:false,fragments:false,guide:false,search:{books:0,bench:0,box:0}}}graphicsQuality=['auto','hd','eco','ultra'].includes(v.graphicsQuality)?v.graphicsQuality:'auto';document.getElementById('graphicsQuality').value=graphicsQuality;zoom=v.cameraVersion===11&&[1,1.65,2.2].includes(v.zoom)?v.zoom:1.65;document.getElementById('zoom').value=String(zoom);campusMotion.value=['off','slow'].includes(v.campusMotion)?v.campusMotion:'on';PacoClick.setMode(v.navigationMode);soundOn=v.soundOn!==false;updateSound();let dest=Object.hasOwn(scenes,v.scene)?v.scene:'campus';changeScene(dest);let p=v.player;if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&dirs.includes(p.dir)){
 if(!isBlocked(p.x,p.y))setPlayer(p.x,p.y,p.dir);
 else if((dest!=='campus'&&dest!=='library2'&&!inLogistics(dest))||!restoreNearbyPosition(p))setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);
}else setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);return true}catch(e){storageOK=false;return false}}
function updateSound(){let b=document.getElementById('sound');b.textContent='Sonido: '+(soundOn?'sí':'no');b.setAttribute('aria-pressed',String(soundOn))}
document.getElementById('sound').onclick=()=>{soundOn=!soundOn;updateSound();saveGame();if(!pauseDialog.open)canvas.focus()};
document.getElementById('exploreRankingButton').onclick=()=>{if(!ready||transition||dlg.open)return;if(pauseDialog.open)pauseDialog.close();showExplorationRanking()};document.getElementById('saveMenu').onclick=()=>{if(!ready||transition||dlg.open)return;if(pauseDialog.open)pauseDialog.close();if(pacoFinalPreview)return logDialog('Vista previa del final','Las recompensas y efectos están desbloqueados únicamente para revisión. Tu partida normal se conserva intacta.',[['Repetir cinemática final',previewFinale],['Volver a mi partida real',leaveFinalPreview],['Continuar explorando',()=>dlg.close()]]);if(PACO_TEST_MODE)return logDialog('Modo prueba · partida temporal','Progreso de esta sesión: '+completeCount()+'/3. Al cerrar o recargar, todo comienza desde cero. No se guarda el ranking.',[['Nueva prueba',confirmTestReset],['Reiniciar misión',testMissionMenu],['Consultar tiempos temporales',showTimes],['Continuar',()=>dlg.close()]]);logDialog('Tu partida','Progreso: '+completeCount()+'/3. '+(run.practice?'Modo práctica: no registra ranking.':'Modo desafío: registra la marca local al finalizar.')+'\nEl tiempo sigue contando al cerrar el juego. El guardado depende del almacenamiento de este navegador.',[['Guardar y continuar',()=>{saveGame();dlg.close()}],['Nueva partida',confirmNewRun],['Consultar ranking',showRanking]]);let input=document.createElement('input');input.id='saveName';input.maxLength=22;input.value=run.name;input.setAttribute('aria-label','Nombre para el ranking');input.placeholder='Nombre para el ranking';input.disabled=run.finished!==null;input.addEventListener('change',()=>{run.name=input.value.trim().slice(0,22)||'PACO';saveGame()});document.getElementById('logOptions').prepend(input)};
window.addEventListener('pagehide',saveGame);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveGame()});

function lowerLibraryMask(img){
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const m=c.getContext('2d',{willReadFrequently:true});m.drawImage(img,0,0);
 m.save();m.beginPath();m.rect(1256,233,73,241);m.clip();m.fillStyle='#000';m.fillRect(1256,233,73,241);
 m.fillStyle='#fff';for(const o of libraryMap.collisions){m.beginPath();m.moveTo(...o.points[0]);for(const p of o.points.slice(1))m.lineTo(...p);m.closePath();m.fill()}m.restore();
 m.fillStyle='#fff';const o=libraryGroundStair.collision;m.beginPath();m.moveTo(...o.points[0]);for(const p of o.points.slice(1))m.lineTo(...p);m.closePath();m.fill();
 return m.getImageData(0,0,W,H).data;
}
function getMask(img,shore=false){let c=document.createElement('canvas');c.width=W;c.height=H;let mc=c.getContext('2d',{willReadFrequently:true});mc.drawImage(img,0,0);
 if(shore){
  // World-space bank includes the bridge, waterfall and the southern rocks.
  // Extend the mask by the player foot radius so grazing the bank stays dry.
  const bank=new Path2D('M939 812L955 765L1019 746L1102 704L1180 673L1238 628L1280 611L1357 614L1368 706L1329 725L1274 749L1234 767L1220 787L1227 806L1231 841L1207 870L1153 889L1103 881L1031 869L984 855Z');
  mc.fillStyle=mc.strokeStyle='#fff';mc.lineJoin='round';mc.lineWidth=campusMap.player.radius*2;
  mc.fill(bank);mc.stroke(bank);
 }
 return mc.getImageData(0,0,W,H).data}
// The title screen is a separate modal state: no movement, timers started, or autosaves
// from an unstarted run. Reviewer and QA harnesses still retain their isolated direct entry.
const launchDialog=document.getElementById('pacoLaunch'),creatorScreen=document.getElementById('pacoCreator'),titleScreen=document.getElementById('pacoTitle'),newForm=document.getElementById('pacoNewForm'),newName=document.getElementById('pacoNewName'),continueButton=document.getElementById('pacoContinue'),newButton=document.getElementById('pacoNew');
let hasSavedPartida=false,creatorTimer=0,creatorTypingTimer=0,launchAvatarAngle=0,launchAvatarTick=0;
const launchVariant=document.getElementById('pacoNewVariant'),launchPose=document.getElementById('pacoNewPose'),launchAvatar=document.getElementById('pacoNewAvatar');
const creatorNameText='Juan Esteban Pérez';
function startCreatorTyping(){
 const el=document.getElementById('pacoCreatorName');if(reducedMotion){el.textContent=creatorNameText;return}
 let index=0;el.textContent='';
 function type(){if(creatorScreen.hidden)return;el.textContent=creatorNameText.slice(0,++index);if(index<creatorNameText.length)creatorTypingTimer=setTimeout(type,78);else creatorScreen.classList.add('creator-written')}
 creatorTypingTimer=setTimeout(type,380);
}
function buildTitleVariants(){
 if(launchVariant.options.length)return;
 const man=document.createElement('optgroup'),woman=document.createElement('optgroup');man.label='Masculino';woman.label='Femenino';
 PacoApprovedPlayer.names.forEach((name,index)=>{const option=document.createElement('option');option.value=String(index);option.textContent=name;(index<10?man:woman).append(option)});
 launchVariant.append(man,woman);launchVariant.value='0';
}
function renderTitleAvatar(t=performance.now(),force=false){
 if(!ready||newForm.hidden||(!force&&t-launchAvatarTick<42))return;
 launchAvatarTick=t;
 const c=launchAvatar.getContext('2d'),variant=PacoApprovedPlayer.clean(Number(launchVariant.value)),action=launchPose.value||'idle',time=reducedMotion?0:t/1000;
 document.getElementById('pacoAvatarVariantLabel').textContent=PacoApprovedPlayer.names[variant];
 document.getElementById('pacoAvatarDirection').textContent=['Frente','Derecha','Espalda','Izquierda'][launchAvatarAngle];
 c.clearRect(0,0,launchAvatar.width,launchAvatar.height);c.save();c.translate(230,465);
 c.beginPath();c.ellipse(0,4,145,22,0,0,Math.PI*2);c.fillStyle='#00163090';c.fill();c.imageSmoothingEnabled=false;
 PacoApprovedPlayer.draw(c,variant,directions[launchAvatarAngle],action,(time*(action==='run'?1.42:1)*1.5)%1,time,action==='crouch'?1:0,action==='dance'&&!reducedMotion?1:0,410,{lean:reducedMotion?0:action==='run'?1:action==='walk'?.22:0,idle:!reducedMotion&&action==='idle',time});
 c.restore();
}
function cycleTitleVariant(delta){const count=PacoApprovedPlayer.names.length;launchVariant.value=String((PacoApprovedPlayer.clean(Number(launchVariant.value))+delta+count)%count);renderTitleAvatar(performance.now(),true)}

function showTitle(){clearTimeout(creatorTimer);clearTimeout(creatorTypingTimer);creatorScreen.hidden=true;titleScreen.classList.remove('paco-customizing');titleScreen.hidden=false;newForm.hidden=true;continueButton.hidden=false;newButton.hidden=false;if(ready)(hasSavedPartida?continueButton:newButton).focus()}
function configureTitle(restored){
 hasSavedPartida=!!restored&&(run.introSeen||run.started!==null||run.name!=='PACO'||completeCount()>0);
 continueButton.disabled=!hasSavedPartida;newButton.disabled=false;
 document.getElementById('pacoTitleStatus').textContent=hasSavedPartida?'Tu aventura te espera':'Elige cómo empezar';
 document.getElementById('pacoSaveDetail').textContent=hasSavedPartida?run.name+' · '+completeCount()+'/3 misiones · '+(run.grandClaimed?'Aventura completada':timeText(campaignTime())):'No hay una partida guardada';
 if(!creatorScreen.hidden)return;if(newForm.hidden)(hasSavedPartida?continueButton:newButton).focus();
}
function openTitleMenu(){
 if(!ready||transition||launchActive)return;saveGame();releaseMovement();launchActive=true;
 document.body.classList.add('paco-launch-active');if(!launchDialog.open)launchDialog.showModal();configureTitle(true);showTitle();
}
function closeTitle(){
 clearTimeout(creatorTimer);launchActive=false;document.body.classList.remove('paco-launch-active');launchDialog.close();last=0;lastCinematicSeason=effectiveSeason();releaseMovement();render();canvas.focus({preventScroll:true});
}
function showNewPartida(){
 if(!ready)return;continueButton.hidden=true;newButton.hidden=true;newForm.hidden=false;titleScreen.classList.add('paco-customizing');newName.value='';newName.setCustomValidity('');buildTitleVariants();launchVariant.value='0';launchPose.value='idle';launchAvatarAngle=0;document.getElementById('pacoReplaceWarning').hidden=!hasSavedPartida;renderTitleAvatar(performance.now(),true);newName.focus();
}
function startNamedPartida(name,variant){
 if(!ready||!launchActive)return;
 run=newRun();run.name=name;run.playerVariant=PacoApprovedPlayer.clean(variant);run.avatar=PacoAvatar.clean({...run.avatar,sex:run.playerVariant>=10?'woman':'man'});hammerEffect=null;resetMiloTrail();Object.assign(log,newWorkshopLog());Object.assign(office,newOfficeLog());propMotion.clear();revealed.clear();reset();lastSnapshot='';lastCinematicSeason=effectiveSeason();closeTitle();saveGame();introStory();
}
document.getElementById('pacoSkipCreator').onclick=showTitle;
newButton.onclick=showNewPartida;
document.getElementById('pacoCancelNew').onclick=showTitle;
newName.addEventListener('input',()=>newName.setCustomValidity(''));
launchVariant.addEventListener('change',()=>renderTitleAvatar(performance.now(),true));
launchPose.addEventListener('change',()=>renderTitleAvatar(performance.now(),true));
document.getElementById('pacoVariantPrev').onclick=()=>cycleTitleVariant(-1);
document.getElementById('pacoVariantNext').onclick=()=>cycleTitleVariant(1);
document.getElementById('pacoAvatarTurnLeft').onclick=()=>{launchAvatarAngle=(launchAvatarAngle+3)%4;renderTitleAvatar(performance.now(),true)};
document.getElementById('pacoAvatarTurnRight').onclick=()=>{launchAvatarAngle=(launchAvatarAngle+1)%4;renderTitleAvatar(performance.now(),true)};
newForm.addEventListener('submit',e=>{e.preventDefault();const value=newName.value.trim();if(!value||!/[\p{L}\p{N}]/u.test(value)){newName.setCustomValidity('Escribe un nombre válido.');newName.reportValidity();return}startNamedPartida(PacoAvatar.validName(value),Number(launchVariant.value))});
continueButton.onclick=()=>{if(!ready||!hasSavedPartida)return;closeTitle();if(!run.introSeen&&run.started===null)introStory();else saveGame()};
document.getElementById('pacoTitleExit').onclick=()=>{if(hasSavedPartida){launchActive=false;saveGame()}exitToAula()};
launchDialog.addEventListener('cancel',e=>{e.preventDefault();if(!creatorScreen.hidden)showTitle();else if(!newForm.hidden)showTitle()});
if(launchActive){document.body.classList.add('paco-launch-active');launchDialog.showModal();startCreatorTyping();creatorTimer=setTimeout(showTitle,reducedMotion?1200:4200)}

(async()=>{try{await Promise.all([
(async()=>{const [ca,cm,la,lm,wa,stockArt,winter,...sprites]=await Promise.all([load(assets.map),load(assets.mask),load(libraryAssets.map),load(libraryAssets.mask),load('assets/'+tallerMap.background),load('assets/'+warehouseMap.background),load('assets/campus-noel.webp'),...dirs.map(d=>load(assets[d]))]);Object.assign(scenes,{campus:{art:ca,winter,mask:getMask(cm,true)},library:{art:la,mask:lowerLibraryMask(lm)},workshop:{art:wa,mask:logisticsMask(tallerMap)},warehouse:{art:stockArt,mask:logisticsMask(warehouseMap)}});dirs.forEach((d,i)=>atlases[d]=sprites[i]);})(),
(async()=>{const upperArt=await load('assets/'+libraryUpperMap.background);const upperMask=document.createElement('canvas');upperMask.width=W;upperMask.height=H;const ug=upperMask.getContext('2d',{willReadFrequently:true});ug.fillStyle='#000';ug.fillRect(0,0,W,H);ug.fillStyle='#fff';for(const o of libraryUpperMap.collisions){ug.beginPath();ug.moveTo(...o.points[0]);for(const p of o.points.slice(1))ug.lineTo(...p);ug.closePath();ug.fill()}scenes.library2={art:upperArt,mask:ug.getImageData(0,0,W,H).data};})(),
Promise.all(Object.entries(officeMaps).map(async([id,m])=>{scenes[id]={art:await load('assets/'+m.background),mask:logisticsMask(m)}})),
(async()=>{const [ha,hm]=await Promise.all([load(hubAssets.map),load(hubAssets.mask)]);scenes.hub={art:ha,mask:getMask(hm)};})(),
(async()=>{await Promise.all([CampusPeople.prepare(load,npcAssets),PacoLiving.prepare(load)]);await Promise.all(Object.entries(npcAssets).filter(([id])=>!CampusPeople.has(id)).map(async ([id,url])=>{npcImages[id]=await load(url)}));})(),
Promise.all(Object.keys(rewardTitles).map(async id=>{rewardImages[id]=await load(awardSource(id))})),
prepareChristmas(),PacoApprovedPlayer.prepare(),
(async()=>{[libraryPropAtlas,scoreArt,miloAtlas]=await Promise.all([load('./assets/library-motion-approved.png'),load('./assets/score-v19.png'),load('./assets/milo-motion-approved.png')])})(),
Promise.all(['connector','sealed'].map(async id=>{workshopArt[id]=await load('./assets/log-'+id+'.svg')}))
]);startupLoading=false;startupImages.clear();placeStoryActors();changeScene('campus');ready=true;const restored=restoreGame(),previewSeeded=(!restored||completeCount()!==3||!run.grandClaimed||!docReady()||!log.done)&&seedFinalPreview();if(!launchActive&&!PACO_TEST_MODE&&!restored&&!previewSeeded)saveGame();document.getElementById('zoom').value=String(zoom);lastCinematicSeason=effectiveSeason();resizeWorld();updateJournal();updateSound();if(pacoQA)document.getElementById('debug').hidden=false;if(pacoQA||PACO_TEST_MODE)document.getElementById('practiceTools').hidden=false;if(PACO_TEST_MODE){document.getElementById('saveMenu').textContent='Gestionar prueba';document.getElementById('pacoSaveStatus').textContent='Modo prueba · sin guardado ni ranking';}else{document.getElementById('pacoSaveStatus').textContent=pacoFinalPreview?'Vista previa · no cuenta para el ranking':(officialPaco?'Guardado oficial · Supabase':'Práctica local · sin ranking global');document.getElementById('previewBanner').hidden=!pacoFinalPreview;document.getElementById('previewControls').hidden=!pacoFinalPreview;}if(pacoQA)window.pacoTest={living:PacoLiving,environment:PacoEnvironment,npcList,sceneNPCs,player,isBlocked,move,zone,reset,render,interact,get map(){return map},get scene(){return scene},get transition(){return transition},get ready(){return ready},get log(){return log},get office(){return office},get progress(){return run},testMode:PACO_TEST_MODE,christmasArt,christmasLit,resetTestMission,resetTestRun,talkStory,libraryGuide,libraryProps,propPosition,propState,libraryPropBlocked,carols,errand,carolerUnlocked,pianoAvailable,pianoManualCount,pianoPlaying,concertTimeline,appleStage,questVisible,hammerBusy,canStrikeTree,get hub(){return hubMap},get rank(){return rank},get scenes(){return scenes},get depthRegions(){return depthRegions},changeScene,setPlayer,startMission,finishMission,saveGame,showRanking,travelFloor,workshopInteract,officeInteract,libraryChallenge,hubInteract,workshopGuideStep,workshopGuideDestination,workshopGuideActive,processTemplates,docStep,docCase,docReady,finalPreview:pacoFinalPreview,seedFinalPreview,portalSpec,portalSolidAt,portalApproach,portalDistance,objectApproach,actorApproach,staticFootprintBlocked,treeAssistReady,travelLibraryFloor};if(!launchActive)canvas.focus();document.body.dataset.gameReady='true';requestAnimationFrame(tick);PacoReview.init();if(levelLab)PacoReview.open();else if(previewSeeded)previewFinale();else if(launchActive)configureTitle(restored);else if(!pacoQA&&!run.introSeen&&run.started===null)introStory()}catch(e){startupLoading=false;startupImages.clear();document.body.dataset.gameReady='error';status.textContent='Error al cargar el escenario';message.textContent=e.message;if(launchActive){showTitle();document.getElementById('pacoTitleStatus').textContent='No se pudo cargar el campus. Vuelve a abrir el juego.';}console.error(e)}})();
