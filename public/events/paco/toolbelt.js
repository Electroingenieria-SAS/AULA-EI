// V75: tool belt is an interface to existing mission state, not a new inventory.
const PacoTools=(()=>{
 let armed=null,signature='',lastUpdate=-Infinity;
 const toolDefs=[
  {id:'scanner',label:'Lector',key:'1',icon:()=>readerSprite.url??=readerSprite().toDataURL(),owned:()=>log.scanner&&!log.done,help:'Selecciona una etiqueta o estantería. El lector abrirá la pantalla de escaneo.'},
  {id:'hammer',label:'Mazo',key:'2',icon:()=>'assets/quest-hammer.svg',owned:()=>appleStage()===1,help:'Selecciona el manzano para acercarte al punto de golpeo.'},
  {id:'scores',label:'Partituras',key:'3',icon:()=>'assets/score-v19.png',owned:()=>libraryProps.some(p=>propState(p)===2),help:'Consulta las partituras encontradas.'},
  {id:'notebook',label:'Libreta',key:'4',icon:()=>'assets/doc-notebook.svg',owned:()=>!!office.process,help:'Consulta tu expediente de proceso.'},
  {id:'camera',label:'Cámara',key:'5',icon:()=>'assets/doc-camera.svg',owned:()=>!!office.process&&!office.done,help:'Selecciona la estación de fotografía indicada.'},
  {id:'watch',label:'Cronómetro',key:'6',icon:()=>'assets/doc-watch.svg',owned:()=>!!office.process&&!office.done,help:'Selecciona la estación que debes cronometrar.'}
 ];
 const available=()=>ready&&!PacoExplore.fishingActive&&!dlg.open&&!pauseDialog.open&&!transition&&!hammerBusy()&&!assistedMove;
 function text(value){const e=document.getElementById('pacoToolHint');if(e&&e.textContent!==value)e.textContent=value;}
 function compatible(id,z){
  if(!z)return false;
  if(id==='scanner')return inLogistics(scene)&&z.id.startsWith('log_')&&Object.hasOwn(workshopStock,z.id.slice(4));
  if(id==='hammer')return scene==='campus'&&z.npc?.item==='tree'&&canStrikeTree();
  const step=docStep();
  return scene.startsWith('office')&&step?.scene===scene&&step.target===z.id&&(id==='camera'&&['photo1','photo2'].includes(step.id)||id==='watch'&&['time1','time2'].includes(step.id));
 }
 function clear(){armed=null;signature='';}
 function use(id){
  const t=toolDefs.find(q=>q.id===id);
  if(!available()||!t?.owned())return;
  if(id==='scores'){PacoClick.cancel();clear();libraryNotebook();return;}
  if(id==='notebook'){PacoClick.cancel();clear();docHelp();return;}
  const z=PacoClick.selected;
  if(compatible(id,z)){clear();PacoClick.cancel();interactTarget(z);return;}
  armed=armed===id?null:id;signature='';text(armed?t.help:'Selecciona una herramienta o un objetivo.');update(true);
 }
 function arrive(z){
  if(armed&&compatible(armed,z)){clear();interactTarget(z);return;}
  // People, doors and stairs use explicit click selection; other stations
  // remain selected until a second click or the appropriate tool is used.
  if(z.npc&&!z.npc.item||portalSpec(z.id)||['library_up','library_down','enter_stock','leave_stock','office_elevator','office_stairs'].includes(z.id)){
   clear();interactTarget(z);return;
  }
  text(armed?'Herramienta seleccionada. Busca su objetivo.':'En posición · vuelve a pulsar el objetivo o usa la herramienta.');
  update(true);
 }
 function activateSelected(){const z=PacoClick.selected;if(!z||!available())return false;clear();PacoClick.cancel();interactTarget(z);return true;}
 function update(force=false){
  const root=document.getElementById('pacoToolbelt');if(!root)return;
  root.hidden=!ready||PacoExplore.fishingActive||dlg.open||pauseDialog.open||!!transition;
  if(root.hidden)return;
  const now=performance.now();if(!force&&now-lastUpdate<120)return;lastUpdate=now;
  const current=toolDefs.map(t=>[t.id,t.owned()]);if(armed&&!current.some(([id,owned])=>id===armed&&owned))armed=null;
  const sig=JSON.stringify([current,armed,!!PacoClick.selected]);
  if(sig===signature)return;signature=sig;
  for(const t of toolDefs){
   const b=root.querySelector('[data-tool="'+t.id+'"]'),owned=t.owned();b.disabled=!owned;b.setAttribute('aria-pressed',String(armed===t.id));b.dataset.owned=String(owned);b.title=owned?t.help:'Aún no disponible';b.querySelector('img').src=t.icon();
  }
  const button=document.getElementById('pacoUseSelected');button.disabled=!PacoClick.selected;
 }
 function init(){
  const root=document.getElementById('pacoToolSlots');
  for(const t of toolDefs){
   const b=document.createElement('button');b.type='button';b.dataset.tool=t.id;b.disabled=true;b.setAttribute('aria-label',t.label);b.setAttribute('aria-pressed','false');
   const im=document.createElement('img');im.alt='';const k=document.createElement('kbd');k.textContent=t.key;const span=document.createElement('span');span.textContent=t.label;
   b.append(k,im,span);b.onclick=()=>use(t.id);root.append(b);
  }
  document.getElementById('pacoUseSelected').onclick=activateSelected;
  window.addEventListener('keydown',e=>{
   if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('input,select,textarea,[contenteditable=true]')||!available())return;
   const t=toolDefs.find(q=>q.key===e.key);if(t){e.preventDefault();use(t.id);}
  });
 }
 return {init,update,use,arrive,clear,activateSelected,get armed(){return armed;}};
})();
