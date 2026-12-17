/* V77: cinematic presentation only. No mission mutation, timers or rewards. */
const PacoCinema=(()=>{
 const scenesInfo={
 campus:['CAMPUS EI','El corazón de Electroingeniería','Explora las tres rutas de la aventura.'],
 library:['CAPÍTULO I · BIBLIOTECA','Las notas perdidas','Descubre las partituras y devuelve la música.'],
 library2:['CAPÍTULO I · BIBLIOTECA','El archivo del segundo piso','Explora la colección y busca las pistas.'],
 workshop:['CAPÍTULO II · LOGÍSTICA','Un pedido por resolver','Coordina al equipo y prepara la orden.'],
 warehouse:['CAPÍTULO II · LOGÍSTICA','Reserva de inventario','Verifica el material y sus etiquetas.'],
 office1:['CAPÍTULO III · OFICINAS','Atención y soporte','Investiga el proceso y recoge evidencias.'],
 office2:['CAPÍTULO III · OFICINAS','Gestión y procesos','Contrasta la información con el equipo.'],
 office3:['CAPÍTULO III · OFICINAS','Dirección y estrategia','Presenta y valida el expediente.'],
 hub:['CENTRO DE MISIONES','Salón de los logros','Consulta las medallas y el progreso.']
 };
 const missionInfo={library:'Las notas perdidas',workshop:'Un pedido por resolver',office:'El expediente de mejora'};
 let queue=[],current=null,until=0,lastScene=null;
 function el(tag,cls,txt){const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n}
 function announce(data){
  if(!data)return;queue=queue.filter(q=>q.key!==data.key);
  if(current?.key===data.key)return;
  queue.push(data);if(queue.length>3)queue.shift();
 }
 function location(id){
  if(lastScene===id)return;lastScene=id;const p=scenesInfo[id];if(!p)return;
  // Only the most recent arrival remains queued during a room transition.
  queue=queue.filter(q=>q.kind!=='location');
  announce({key:'location:'+id,kind:'location',kicker:p[0],title:p[1],body:p[2]});
 }
 function mission(id,done){
  if(!missionInfo[id])return;
  announce({key:id+':'+done,kind:done?'success':'mission',kicker:done?'MISIÓN CUMPLIDA':'NUEVA MISIÓN',title:missionInfo[id],body:done?'Medalla desbloqueada · Visita el Centro de Misiones.':'Consulta la guía y sigue el siguiente objetivo.'});
 }
 function tick(now){
  const root=document.getElementById('pacoChapter');if(!root)return;
  if(!ready||transition||dlg.open||pauseDialog.open){if(current){queue.unshift(current);current=null;until=0;}root.hidden=true;return;}
  if(current&&now<until)return;
  current=null;root.hidden=true;
  if(!queue.length)return;
  current=queue.shift();until=now+3800;
  root.dataset.kind=current.kind;
  root.replaceChildren(el('small','paco-chapter-kicker',current.kicker),el('strong','paco-chapter-title',current.title),el('span','paco-chapter-copy',current.body));
  root.hidden=false;
  if(!reducedMotion&&root.animate)root.animate([{opacity:0,transform:'translate(-50%,-8px)'},{opacity:1,transform:'translate(-50%,0)'}],{duration:240,easing:'ease-out'});
 }
 function reset(){queue=[];current=null;until=0;lastScene=null;const r=document.getElementById('pacoChapter');if(r)r.hidden=true;}
 function clearDialog(){
  dlg.classList.remove('paco-film-mode');dlg.querySelectorAll('.paco-film-frame,.paco-dialog-location').forEach(n=>n.remove());
 }
 function context(){
  dlg.querySelectorAll('.paco-dialog-location').forEach(n=>n.remove());
  const p=scenesInfo[scene];if(!p)return;
  const n=el('div','paco-dialog-location',p[0]+' / '+map.name);document.getElementById('missionTitle').before(n);
 }
 function frame(key,src,index,total){
  const p=scenesInfo[key==='office'?'office1':key]||scenesInfo.campus;
  const figure=el('figure','paco-film-frame'),im=el('img','story-film');im.src=src;im.alt=p[1];im.decoding='async';
  const cap=el('figcaption','paco-film-caption');cap.append(el('small','',p[0]),el('strong','',p[1]));
  const progress=el('div','paco-film-progress');progress.setAttribute('aria-label','Escena '+(index+1)+' de '+total);
  for(let i=0;i<total;i++){const mark=el('span',i<=index?'seen':'');mark.setAttribute('aria-hidden','true');progress.append(mark);}
  figure.append(im,cap,progress);dlg.classList.add('paco-film-mode');document.getElementById('missionBody').before(figure);
  if(!reducedMotion&&im.animate)im.animate([{opacity:.35,transform:'scale(1.035)'},{opacity:1,transform:'scale(1)'}],{duration:560,easing:'cubic-bezier(.2,.65,.3,1)'});
 }
 return {location,mission,tick,reset,clearDialog,context,frame};
})();
