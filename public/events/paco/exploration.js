/* PACO V78: optional exploration. No main mission or ranking mutations. */
const PacoExplore=(()=>{
 const defs=[
  {id:'campus-seal',scene:'campus',title:'Sello del explorador',kind:'chest',hint:'Busca una pequeña caja de papel cerca de los senderos del campus.',copy:'Un sello antiguo con los colores de EI. El campus guarda muchas historias.'},
  {id:'library-page',scene:'library2',title:'Página del recuerdo',kind:'page',hint:'Examina el suelo del archivo del segundo piso.',copy:'Una página con recuerdos de quienes visitaron la biblioteca.'},
  {id:'workshop-token',scene:'workshop',title:'Ficha del taller',kind:'token',hint:'Recorre los pasillos libres del taller.',copy:'Una ficha de reconocimiento al trabajo en equipo.'},
  {id:'office-pin',scene:'office3',title:'Insignia de mejora',kind:'pin',hint:'Explora la planta de dirección y estrategia.',copy:'Una pequeña insignia que celebra las buenas ideas.'},
  {id:'pond-fish',scene:'campus',title:'Amigo del estanque',kind:'fish',hint:'Busca el cartel de pesca en la orilla accesible del estanque.',copy:'Has observado y liberado un pez. Cuida siempre la naturaleza del campus.'}
 ];
 const byId=new Map(defs.map(d=>[d.id,d]));
 const cache=new Map();let journalSig='',fishRound=null;
 const clean=value=>({found:Array.isArray(value?.found)?[...new Set(value.found.filter(id=>byId.has(id)))]:[]});
 const state=()=>run.exploration||(run.exploration=clean(null));
 const has=id=>state().found.includes(id);
 function reset(){cache.clear();journalSig='';fishRound=null}
 function safe(p){return p.x>30&&p.y>30&&p.x<W-30&&p.y<(map.viewHeight||H)-30&&!isBlocked(p.x,p.y)&&!map.interactions.some(z=>portalDistance(z,p.x,p.y)<45)&&!sceneNPCs().some(n=>Math.hypot(n.x-p.x,n.y-p.y)<62)}
 function candidate(d){
  const origin=map.spawn,start={x:origin.x,y:origin.y},options=[];
  if(d.kind==='fish'){
   // Search the actual dry shore, never place a fishing station in water.
   for(let x=900;x<=1370;x+=24)for(let y=590;y<=940;y+=24){
    const p={x,y};const dist=PacoSound.spatialProbe(x,y).distance;
    if(dist>=22&&dist<=66)options.push(p);
   }
   options.sort((a,b)=>Math.hypot(a.x-start.x,a.y-start.y)-Math.hypot(b.x-start.x,b.y-start.y));
  }else{
   for(const r of [180,148,112,220,84,260,56])for(let i=0;i<16;i++){
    const angle=(i*2*Math.PI/16)+.39;options.push({x:Math.round(start.x+r*Math.cos(angle)),y:Math.round(start.y+r*Math.sin(angle))});
   }
  }
  let attempts=0;
  for(const p of options){
   const a={x:p.x,y:p.y+24,face:'up'};
   if(!safe(p)||!safe(a)||!portalClearPath(a.x,a.y,p.x,p.y))continue;
   if([...cache.values()].some(o=>o&&o.scene===scene&&Math.hypot(p.x-o.x,p.y-o.y)<85))continue;
   // Every discovery must be connected to the actual scene entrance.
   if(++attempts>12)break;
   if(!PacoClick.groundPath(a,start))continue;
   return {...d,...p,anchor:a};
  }
  return null;
 }
 function objects(){
  if(!ready||!map)return [];
  return defs.filter(d=>d.scene===scene&&!has(d.id)).map(d=>{
   if(!cache.has(d.id))cache.set(d.id,candidate(d));return cache.get(d.id)
  }).filter(Boolean);
 }
 function get(id){return objects().find(o=>o.id===id)||null}
 function targetAt(p){const o=objects().find(o=>Math.abs(p.x-o.x)<=18&&p.y>=o.y-34&&p.y<=o.y+7);return o?{id:o.id,x:o.x,y:o.y,npc:false,explore:true,kind:'secret',label:o.kind==='fish'?'Pescar': 'Examinar hallazgo'}:null}
 function at(o,x=player.x,y=player.y){return !!o&&!has(o.id)&&Math.hypot(x-o.anchor.x,y-o.anchor.y)<=(PacoClick.mode==='click'?3:9)&&!isBlocked(x,y)&&portalClearPath(x,y,o.x,o.y)}
 function zone(){const o=objects().find(o=>at(o));return o?{id:o.id,explore:true,label:o.kind==='fish'?'Pescar':'Examinar hallazgo'}:null}
 function sprite(kind){return PacoTreasureArt.sprite(kind)}
 function renderables(){return objects().map(o=>({id:'explore_'+o.id,depth:o.y,draw:()=>{
  const h=34;ctx.save();pacoClipActor(ctx,depthRegions,o.y,{left:o.x-20,right:o.x+20,top:o.y-h,bottom:o.y+4});
  const paint=c=>{c.save();c.imageSmoothingEnabled=false;c.drawImage(sprite(o.kind),Math.round(o.x-h/2),Math.round(o.y-h),h,h);c.restore()};
  renderContactShadow(o.x,o.y,13,4,paint);if(debug||transition)paint(ctx);else PacoLighting.paintActor(ctx,worldLighting,campusFrame,o.x,o.y,graphicsQuality,paint);
  if(!reducedMotion&&Math.hypot(player.x-o.x,player.y-o.y)<120){const t=performance.now()/1000;ctx.globalAlpha=.5+.4*Math.sin(t*3);ctx.fillStyle='#ffedb5';ctx.fillRect(o.x+13,o.y-27,2,6);ctx.fillRect(o.x+11,o.y-25,6,2);}
  ctx.restore();
 }}))}
 function obtain(id){
  const o=get(id);if(!o||!at(o))return false;
  state().found.push(id);fishRound=null;saveGame();PacoSound.emit('collect');updateJournal();
  logDialog('¡Descubrimiento!',o.title+' · '+o.copy+'\n\nColección: '+state().found.length+'/'+defs.length,[['Continuar explorando',()=>dlg.close()]]);
  const figure=wsNode('figure','explore-portrait explore-reward'),im=document.createElement('canvas');im.width=192;im.height=192;const c=im.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(sprite(o.kind),0,0,192,192);figure.append(im);document.getElementById('missionBody').before(figure);
  return true;
 }
 function inspect(id){
  const o=get(id);if(!o||!at(o)){message.textContent='Colócate frente al hallazgo para examinarlo.';return;}
  if(o.kind==='fish')return fishing(o);
  logDialog('Hallazgo del campus','Has encontrado un objeto especial. Examínalo y guárdalo en tu colección de descubrimientos.',[['Examinar y guardar',()=>obtain(id)],['Dejar para después',()=>dlg.close()]]);
  const figure=wsNode('figure','explore-portrait'),im=document.createElement('canvas');im.width=192;im.height=192;const c=im.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(sprite(o.kind),0,0,192,192);figure.append(im);document.getElementById('missionBody').before(figure);
 }
 function fishing(o){
  fishRound={id:o.id,index:0,biteAt:0};const phases=['Lanza el sedal','Espera a que el pez se acerque','Recoge suavemente','Libera el pez'];
  function show(){
   if(!fishRound||!at(o))return;
   const i=fishRound.index;
   logDialog('Pesca tranquila · '+(i+1)+'/4',['Elige un punto tranquilo de la orilla.','Observa el flotador. Cuando el pez pique, se habilitará el botón para continuar.','El pez ha picado. Recoge el sedal con cuidado.','Ya puedes observarlo y devolverlo al agua.'][i],[[phases[i],()=>{
    if(!fishRound||fishRound.index!==i||!at(o))return;
    PacoSound.foley(i===2?'splash':'bubbles',.6);
    if(i===1&&performance.now()<fishRound.biteAt)return;
    if(i===3)obtain(o.id);else{fishRound.index++;show()}
   }],['Salir de la pesca',()=>{fishRound=null;dlg.close()}]]);
   const frame=wsNode('div','explore-fishing');frame.dataset.phase=String(i);frame.append(wsNode('span','explore-ripple'),wsNode('span','explore-float'),wsNode('small','',phases[i]));
   document.getElementById('missionBody').before(frame);
   if(i===1){
    const round=fishRound,button=document.querySelector('#logOptions button');
    round.biteAt=performance.now()+(reducedMotion?500:1800);button.disabled=true;frame.dataset.bite='waiting';
    setTimeout(()=>{if(fishRound!==round||round.index!==1||!dlg.open||!frame.isConnected)return;frame.dataset.bite='ready';frame.querySelector('small').textContent='¡Picó!';button.disabled=false;PacoSound.foley('bubbles',.65);},reducedMotion?500:1800);
   }
  }
  show();
 }
 function updateJournal(){
  const panel=document.getElementById('exploreCollection');if(!panel)return;const found=state().found,sig=found.join('|');
  if(sig===journalSig&&panel.children.length)return;journalSig=sig;
  document.getElementById('exploreCount').textContent=found.length+'/'+defs.length;
  panel.replaceChildren(...defs.map(d=>{
   const item=wsNode('div','explore-collection-item '+(has(d.id)?'found':'locked')),im=document.createElement('canvas');im.width=48;im.height=48;const c=im.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(sprite(d.kind),0,0,48,48);
   const copy=wsNode('div');copy.append(wsNode('strong','',has(d.id)?d.title:'Descubrimiento pendiente'),wsNode('small','',has(d.id)?d.copy:d.hint));item.append(im,copy);return item;
  }));
 }
 return {clean,reset,objects,get,targetAt,at,zone,renderables,inspect,updateJournal,sprite,has,obtain};
})();
