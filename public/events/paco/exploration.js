/* PACO V78: optional exploration. No main mission or ranking mutations. */
const PacoExplore=(()=>{
 const defs=[
  {id:'campus-seal',scene:'campus',title:'Botas de sendero',kind:'chest',reward:'boots',points:80,hint:'Examina el borde de la vegetación y las estructuras del campus.',copy:'Aumentan un 12 % la velocidad de desplazamiento, tanto con teclado como con clic.'},
  {id:'library-page',scene:'library2',title:'Mapa de explorador',kind:'page',reward:'page',points:60,hint:'Busca junto a los muebles del archivo del segundo piso.',copy:'Amplía el radio de detección de secretos de 84 a 170 unidades.'},
  {id:'workshop-token',scene:'workshop',title:'Impulso logístico',kind:'token',reward:'boost',points:80,hint:'Inspecciona los rincones junto a las estructuras del taller.',copy:'Eleva el multiplicador de carrera de 1,42 a 1,62. Se combina con las botas.'},
  {id:'office-pin',scene:'office3',title:'Brújula de mejora',kind:'pin',reward:'compass',points:80,hint:'Revisa los bordes del mobiliario de dirección.',copy:'Muestra la distancia y la dirección del secreto más cercano en el escenario actual.'},
  {id:'pond-fish',scene:'campus',title:'Maestro del estanque',kind:'fish',reward:'fish',points:0,hint:'Busca la orilla accesible del estanque. Pesca cinco veces para dominarla.',copy:'Cada captura válida suma 40 puntos. La primera amplía la ventana de picada a 3,3 s y el radio de detección de secretos a 120 unidades.'}
 ];
 const byId=new Map(defs.map(d=>[d.id,d]));
 const cache=new Map();let journalSig='',fishRound=null;
 const MAX_CATCHES=5;
 const clean=value=>{const found=Array.isArray(value?.found)?[...new Set(value.found.filter(id=>byId.has(id)))]:[];
  const catches=Math.max(found.includes('pond-fish')?1:0,Math.min(MAX_CATCHES,Number.isInteger(value?.catches)?Math.max(0,value.catches):0));
  if(catches&&!found.includes('pond-fish'))found.push('pond-fish');return {found,catches};
 };
 const state=()=>run.exploration||(run.exploration=clean(null));
 const has=id=>state().found.includes(id);
 const points=(value=state())=>clean(value).found.reduce((sum,id)=>sum+(byId.get(id)?.points||0),0)+clean(value).catches*40;
 function speed(running=false,bending=false){return (bending?.44:running?(has('workshop-token')?1.62:1.42):1)*(has('campus-seal')&&!bending?1.12:1)}
 function recordScore(){if(PACO_TEST_MODE||run.practice||pacoFinalPreview||run.finished===null)return;
  const row=rank.find(r=>r.id===run.id);if(!row)return;
  row.explorePoints=points();try{localStorage.setItem(rankingKey,JSON.stringify(rank))}catch(e){}
 }
 function reset(){cache.clear();journalSig='';cancelFishing()}
 function safe(p){return p.x>30&&p.y>30&&p.x<W-30&&p.y<(map.viewHeight||H)-30&&!isBlocked(p.x,p.y)&&!map.interactions.some(z=>portalDistance(z,p.x,p.y)<45)&&!sceneNPCs().some(n=>Math.hypot(n.x-p.x,n.y-p.y)<62)}
 function candidate(d){
  const origin=map.spawn,start={x:origin.x,y:origin.y},options=[];
  if(d.kind==='fish'){
   const center=CampusWeather.centralFishingPoint();if(!center)return null;
   // The cast target never changes. Pick a reachable dry stand from the
   // southern or western bank, allowing a clear approach beside the trees.
   const candidates=[];
   for(let y=775;y<=930;y+=5)for(let x=890;x<=1250;x+=5){
    const a={x,y,face:'up'},distance=Math.hypot(x-center.x,y-center.y);
    if(distance<68||distance>220||CampusWeather.waterAt(x,y)||!safe(a))continue;
    const dx=(center.x-x)/distance,dy=(center.y-y)/distance;
    const p={x:Math.round(x+dx*12),y:Math.round(y+dy*12)};
    if(!safe(p)||!portalClearPath(x,y,p.x,p.y))continue;
    if([...cache.values()].some(o=>o&&o.scene===scene&&Math.hypot(p.x-o.x,p.y-o.y)<65))continue;
    const sideCost=y>center.y+60?0:45;
    candidates.push({p,a,cost:sideCost+Math.abs(distance-110)*.6+Math.abs(x-center.x)*.13+Math.hypot(x-start.x,y-start.y)*.08});
   }
   candidates.sort((a,b)=>a.cost-b.cost);
   // Test spaced candidates rather than spending the whole search on
   // neighbouring pixels of the same inaccessible bank.
   const tried=[];
   for(const {p,a} of candidates){
    if(tried.some(q=>Math.hypot(q.x-a.x,q.y-a.y)<18))continue;
    if(tried.length>=60)break;tried.push(a);
    if(!PacoClick.groundPath(a,start))continue;
    return {...d,...p,anchor:a,water:{...center}};
   }
   return null;
  }else{
   // Prefer nooks on the edges of authored foreground geometry, rather than open-floor props.
   const cover=depthRegions.filter(o=>o.maxX-o.minX>24&&o.maxY-o.minY>18);
   const near=p=>cover.reduce((m,o)=>Math.min(m,Math.hypot(Math.max(o.minX-p.x,0,p.x-o.maxX),Math.max(o.minY-p.y,0,p.y-o.maxY))),1000);
   for(const r of [180,148,112,220,84,260,56,300,340])for(let i=0;i<24;i++){
    const angle=(i*2*Math.PI/24)+.39;options.push({x:Math.round(start.x+r*Math.cos(angle)),y:Math.round(start.y+r*Math.sin(angle))});
   }
   for(const o of cover)for(const x of [o.minX-12,o.maxX+12,(o.minX+o.maxX)/2])for(const y of [o.minY-8,o.maxY+8,o.depth-8])options.push({x:Math.round(x),y:Math.round(y)});
   for(const p of options)p.cover=near(p);
   options.sort((a,b)=>(a.cover+Math.hypot(a.x-start.x,a.y-start.y)*.06)-(b.cover+Math.hypot(b.x-start.x,b.y-start.y)*.06));
  }
  let attempts=0;
  for(const p of options){
   const a={x:p.x,y:p.y+24,face:'up'};
   if(!safe(p)||!safe(a)||!portalClearPath(a.x,a.y,p.x,p.y))continue;
   if([...cache.values()].some(o=>o&&o.scene===scene&&Math.hypot(p.x-o.x,p.y-o.y)<85))continue;
   // Every discovery must be connected to the actual scene entrance.
   const water=d.kind==='fish'?CampusWeather.fishingPoint(a.x,a.y):null;if(d.kind==='fish'&&!water)continue;
   if(++attempts>20)break;
   if(!PacoClick.groundPath(a,start))continue;
   return {...d,...p,anchor:a,water};
  }
  return null;
 }
 function objects(){
  if(!ready||!map)return [];
  return defs.filter(d=>d.scene===scene&&(d.kind==='fish'||!has(d.id))).map(d=>{
   if(!cache.has(d.id))cache.set(d.id,candidate(d));return cache.get(d.id)
  }).filter(Boolean);
 }
 function get(id){return objects().find(o=>o.id===id)||null}
 function sensed(o){return o.kind==='fish'||Math.hypot(player.x-o.x,player.y-o.y)<=(has('library-page')?170:has('pond-fish')?120:84)}
 function targetAt(p){const o=objects().find(o=>sensed(o)&&Math.abs(p.x-o.x)<=18&&p.y>=o.y-34&&p.y<=o.y+7);return o?{id:o.id,x:o.x,y:o.y,npc:false,explore:true,kind:'secret',label:o.kind==='fish'?'Pescar':'Examinar escondite'}:null}
 function at(o,x=player.x,y=player.y){return !!o&&(o.kind==='fish'||!has(o.id))&&Math.hypot(x-o.anchor.x,y-o.anchor.y)<=(PacoClick.mode==='click'?3:9)&&!isBlocked(x,y)&&portalClearPath(x,y,o.x,o.y)}
 function zone(){const o=objects().find(o=>at(o));return o?{id:o.id,explore:true,label:o.kind==='fish'?'Pescar':'Examinar escondite'}:null}
 function sprite(kind){return PacoTreasureArt.sprite(kind)}
 function fishSprite(index=0,frame=0){const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(CampusNature.sprites(),(frame%40)*48,(index%4)*48,48,48,0,0,48,48);return c}
 function rewardArt(o){return o.kind==='fish'?fishSprite(Math.max(0,state().catches-1)):sprite(o.reward||o.kind)}
 function renderables(){return objects().map(o=>({id:'explore_'+o.id,depth:o.y,draw:()=>{
  if(!sensed(o))return;
  const h=o.kind==='fish'?34:18,dist=Math.hypot(player.x-o.x,player.y-o.y);
  ctx.save();pacoClipActor(ctx,depthRegions,o.y,{left:o.x-20,right:o.x+20,top:o.y-h,bottom:o.y+4},o.x);
  // Outside close inspection range show only a faint glint, not a loose chest.
  if(o.kind==='fish'||dist<46||debug){
   const paint=c=>{c.save();c.imageSmoothingEnabled=false;c.drawImage(sprite(o.kind),Math.round(o.x-h/2),Math.round(o.y-h),h,h);c.restore()};
   renderContactShadow(o.x,o.y,h*.36,3,paint);if(debug||transition)paint(ctx);else PacoLighting.paintActor(ctx,worldLighting,campusFrame,o.x,o.y,graphicsQuality,paint);
  }
  if(o.kind!=='fish'){const t=reducedMotion?0:performance.now()/1000;ctx.globalAlpha=.48+.42*Math.sin(t*3)**2;ctx.fillStyle='#ffedb5';ctx.fillRect(o.x-1,o.y-9,2,6);ctx.fillRect(o.x-3,o.y-7,6,2);}
  ctx.restore();
 }}))}
 function compass(){
  const e=document.getElementById('exploreCompass');if(!e)return;
  const list=ready&&has('office-pin')&&!dlg.open&&!pauseDialog.open&&!transition&&!fishRound?objects().filter(o=>o.kind!=='fish'):[];
  list.sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y));
  const o=list[0];e.hidden=!o;if(!o)return;
  const dx=o.x-player.x,dy=o.y-player.y,d=Math.hypot(dx,dy),dir=['E','SE','S','SO','O','NO','N','NE'][(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8];
  const text='BRÚJULA · '+dir+' · '+Math.round(d)+' u';if(e.textContent!==text)e.textContent=text;
 }
 function reveal(o,bonus,copy){
  logDialog('¡Tesoro encontrado!',o.title+' · +'+bonus+' puntos\n\n'+copy+'\n\nPuntos de exploración: '+points(),[['Continuar explorando',()=>dlg.close()]]);
  beginItemReveal(rewardArt(o));
  updateJournal();saveGame();recordScore();
 }
 function obtain(id){
  const o=get(id);if(!o||o.kind==='fish'||!at(o)||has(id))return false;
  state().found.push(id);reveal(o,o.points,o.copy);return true;
 }
 function inspect(id){
  const o=get(id);if(!o||!at(o)){message.textContent='Colócate frente al hallazgo para examinarlo.';return;}
  if(o.kind==='fish')return fishing(o);
  logDialog('Escondite descubierto','Hay un objeto protegido junto al escenario. Ábrelo para descubrir qué habilidad contiene.',[['Abrir escondite',()=>obtain(id)],['Dejar para después',()=>dlg.close()]]);
  const figure=wsNode('figure','explore-portrait'),im=document.createElement('canvas');im.width=192;im.height=192;const c=im.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(sprite(o.kind),0,0,192,192);figure.append(im);document.getElementById('missionBody').before(figure);
 }
 function updateFishingHUD(){
  const root=document.getElementById('pacoFishing');if(!root)return;
  root.hidden=!fishRound;document.getElementById('stage').classList.toggle('is-fishing',!!fishRound);if(!fishRound)return;
  const r=fishRound,body=document.getElementById('pacoFishingStatus'),button=document.getElementById('pacoFishingAction'),meter=document.getElementById('pacoFishingMeter'),timing=document.getElementById('pacoFishingTiming'),progress=document.getElementById('pacoFishingProgress');
  const labels={ready:['Lanza hacia el centro del estanque.','Lanzar sedal'],cast:['El sedal viaja hacia el centro…','Lanzando…'],wait:['Observa el flotador. El pez se acerca.','Esperando…'],bite:['¡Picó! Engancha el pez.','¡Enganchar!'],reel:['Recoge cuando el indicador esté en verde.','Recoger sedal'],lift:['Recogiendo la captura…','Levantando…'],caught:['¡Captura conseguida! Libera el pez.','Liberar pez'],miss:['El pez escapó. Vuelve a intentarlo.','Volver a lanzar']};
  const [msg,label]=labels[r.phase];if(body.textContent!==msg)body.textContent=msg;if(button.textContent!==label)button.textContent=label;
  button.disabled=['cast','wait','lift'].includes(r.phase);root.dataset.phase=r.phase;meter.max=100;meter.value=r.phase==='bite'?Math.max(0,100*(1-r.elapsed/(r.assisted?3.3:2.2))):0;meter.hidden=r.phase!=='bite';
  timing.hidden=r.phase!=='reel';const value=PacoFishing.gauge(r),[lo,hi]=PacoFishing.safeBand(r);timing.style.setProperty('--timing-position',(value*100)+'%');timing.style.setProperty('--timing-left',(lo*100)+'%');timing.style.setProperty('--timing-width',((hi-lo)*100)+'%');timing.dataset.good=String(PacoFishing.good(r));
  const cue=PacoFishing.good(r)?'¡Ahora!':'Espera el verde';const cueNode=document.getElementById('pacoFishingCue');if(cueNode.textContent!==cue)cueNode.textContent=cue;
  const progressText=r.phase==='reel'?'Recogida '+r.success+'/3 · Tensión '+r.strain+'/3':r.phase==='lift'?'Recogida 3/3':r.phase==='caught'?'Captura lista · +40 pts':'';
  if(progress.textContent!==progressText)progress.textContent=progressText;progress.hidden=!progressText;
  const score=state().catches+'/'+MAX_CATCHES+' capturas · '+points()+' pts';const scoreNode=document.getElementById('pacoFishingScore');if(scoreNode.textContent!==score)scoreNode.textContent=score;
 }
 function cancelFishing(){fishRound=null;const root=document.getElementById('pacoFishing');if(root)root.hidden=true;document.getElementById('stage')?.classList.remove('is-fishing')}
 function fishing(o){
  if(!at(o)||!o.water||scene!=='campus'||!CampusWeather.clearWater(o.water.x,o.water.y,18))return;
  if(state().catches>=MAX_CATCHES){logDialog('Estanque dominado','Has conseguido las cinco capturas y los 200 puntos de pesca. Busca los demás secretos para mejorar tu clasificación.');return}
  releaseMovement();fishRound=PacoFishing.newRound(o,state().catches%4,has('pond-fish')||reducedMotion);
  const dx=o.water.x-player.x,dy=o.water.y-player.y;player.dir=Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up';
  player.moving=false;player.phase=0;updateFishingHUD();canvas.focus({preventScroll:true});
 }
 function fishingAction(){
  const r=fishRound;if(!r)return false;
  const result=PacoFishing.action(r);if(!result)return false;
  if(result==='release'){
   if(state().catches>=MAX_CATCHES||!at(r.o)){cancelFishing();return false}
   const o=r.o;state().catches++;if(!has(o.id))state().found.push(o.id);cancelFishing();
   reveal(o,40,'Captura '+state().catches+'/'+MAX_CATCHES+' liberada. '+(state().catches===1?'Ventana de picada ampliada a 3,3 segundos y detección de secretos a 120 unidades.':'Puntos añadidos a tu clasificación de exploración.'));
   return true;
  }
  if(result==='hook'||result==='reel')PacoSound.foley('bubbles',.65);
  if(result==='strain')PacoSound.foley('splash',.4);
  updateFishingHUD();return true;
 }
 function tick(dt){
  if(!fishRound){compass();return}
  const r=fishRound;if(scene!=='campus'||!at(r.o)||transition||dlg.open||pauseDialog.open){cancelFishing();return}
  if(document.hidden)return;
  const result=PacoFishing.tick(r,dt);
  PacoFishing.followFish(r,campusTime,Math.min(.05,Math.max(0,dt)));
  if(result==='splash'||result==='caught')PacoSound.foley('splash',.68);
  if(result==='bite')PacoSound.foley('bubbles',.85);
  updateFishingHUD();
 }
 function drawFishing(c){if(fishRound&&scene==='campus')PacoFishing.drawRig(c,fishRound,player,PacoApprovedPlayer.height(map.player.height),reducedMotion)}
 function drawFishingFish(c){if(fishRound&&scene==='campus')PacoFishing.drawFish(c,fishRound,reducedMotion)}
 function engagedFish(){return fishRound?.engaged?fishRound.kind:-1}
 function updateJournal(){
  const panel=document.getElementById('exploreCollection');if(!panel)return;const found=state().found,sig=found.join('|')+':'+state().catches;
  if(sig===journalSig&&panel.children.length)return;journalSig=sig;
  document.getElementById('exploreCount').textContent=found.length+'/'+defs.length+' · '+points()+' pts';
  panel.replaceChildren(...defs.map(d=>{
   const item=wsNode('div','explore-collection-item '+(has(d.id)?'found':'locked')),im=document.createElement('canvas');im.width=48;im.height=48;const c=im.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(has(d.id)?rewardArt(d):sprite(d.kind),0,0,48,48);
   const copy=wsNode('div');copy.append(wsNode('strong','',has(d.id)?d.title:'Descubrimiento pendiente'),wsNode('small','',has(d.id)?d.copy+(d.kind==='fish'?' ('+state().catches+'/'+MAX_CATCHES+')':''):d.hint));item.append(im,copy);return item;
  }));
 }
 return {clean,reset,objects,get,targetAt,at,zone,renderables,inspect,updateJournal,sprite,has,obtain,sensed,points,speed,recordScore,tick,drawFishing,drawFishingFish,engagedFish,fishingAction,cancelFishing,fishingDiagnostics(){if(!fishRound)return null;return {phase:fishRound.phase,water:{...fishRound.water},success:fishRound.success,strain:fishRound.strain,gauge:PacoFishing.gauge(fishRound),good:PacoFishing.good(fishRound),rig:PacoFishing.rig(fishRound,player,PacoApprovedPlayer.height(map.player.height),reducedMotion)}},cameraFocus(){return fishRound?{x:(player.x+fishRound.water.x)/2,y:(player.y+fishRound.water.y)/2-17}:null},get fishingActive(){return !!fishRound},get fishingState(){return fishRound?.phase}};
})();
