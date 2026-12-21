/* V79.6 · Read-only mission companion. The game owns progress, movement and clocks. */
const PacoGuide=(()=>{
 const labels={library:'Biblioteca',workshop:'Taller logístico',office:'Oficinas',campaign:'Centro de misiones'};
 const assets={library:'score-v19.png',workshop:'log-connector.svg',office:'doc-notebook.svg',campaign:'ui-reward-grand.svg'};
 const hints={
  library:'Cada interacción cuenta: recoge las hojas antes de ir al piano. Los encargos secundarios desbloquean al cantante.',
  workshop:'Comprueba la referencia, cantidad y estado antes de registrar material. No despaches piezas en cuarentena.',
  office:'Guarda las evidencias de cada etapa antes de avanzar; el expediente comprueba los requisitos.',
  campaign:'Las medallas se retiran en sus pedestales. El trofeo se desbloquea al terminar las tres misiones.'
 };
 const byStep={
  'select':'Elige el proceso que quieras documentar; puedes solicitar uno aleatorio.',
  'interview':'Haz las tres preguntas. El botón de registro se habilita al completar las respuestas.',
  'record':'El registro es evidencia: busca la estación señalada, no el escritorio de la entrevista.',
  'photo1':'Usa la cámara virtual de la estación. No necesitas la cámara de tu dispositivo.',
  'photo2':'Busca la segunda estación; es una evidencia distinta de la fotografía inicial.',
  'time1':'Espera a que el indicador esté verde antes de detener el cronómetro de la actividad.',
  'time2':'Registra el segundo tiempo cuando aparezca la señal verde.',
  'verify':'Compara el control declarado y el observado; no supongas que coinciden.',
  'design':'Ordena las actividades según la evidencia y completa los campos de la plantilla.',
  'review':'Verifica los requisitos del expediente antes de solicitar la revisión.',
  'approve':'La aprobación es el cierre del proceso. Lee el documento antes de confirmar.',
  'reader':'El lector está en Herramientas, a la derecha del portón de Bodega.',
  'b02':'Hay dos etiquetas diferentes. Escanea ambas antes de abandonar la estantería.',
  'pack':'Usa los seis espacios de la caja. El sellado solo se habilita cuando esté completa.'
 };
 const kind=s=>s?.campaign?'campaign':s?.music?'library':s?.phase?'office':s?'workshop':'campaign';
 const format=ms=>{
  if(!Number.isFinite(ms)||ms<0)return '00:00:00';
  const sec=Math.floor(ms/1000);
  return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
 };
 function fallback({scene,missions,grandClaimed,steps}){
  const ids=['library','workshop','office'];
  const pending=ids.find(id=>missions[id].end!==null&&!missions[id].claimed);
  if(pending&&steps[pending])return steps[pending];
  const running=ids.find(id=>missions[id].start!==null&&missions[id].end===null);
  if(running&&steps[running])return steps[running];
  const next=ids.find(id=>missions[id].end===null);
  if(next&&steps[next])return steps[next];
  const claimed=ids.filter(id=>missions[id].claimed).length;
  if(!grandClaimed)return {campaign:true,id:'grand',scene:'hub',target:'hub_grand',title:'Reclama el trofeo de excelencia',action:'Acércate al pedestal central del Centro de Misiones y elige «Reclamar trofeo».',index:4,total:4,done:claimed};
  return {campaign:true,complete:true,id:'complete',scene,target:null,title:'¡Aventura completada!',action:'Las tres misiones y el trofeo están registrados. Puedes continuar explorando el campus.',index:4,total:4,done:4};
 }
 function checkpoint(s,context){
  if(s.complete)return {state:'complete',status:'Desafío completado',comment:'¡Excelente trabajo! Conservas tus tiempos y recompensas en el diario.'};
  const target=context.target,at=!!target&&context.zoneId===target.id;
  if(at)return {state:'ready',status:'Objetivo a tu alcance',comment:context.click?'Selecciona el objetivo marcado para abrir su interacción.':'Pulsa E o Espacio y sigue las opciones de la actividad.'};
  if(target&&context.beacon===false)return {state:'walk',status:'Ruta desactivada',comment:'Pulsa Ruta: no para volver a mostrar las señales de navegación.'};
  if(target?.kind==='travel')return {state:'travel',status:'En camino · '+target.label,comment:'Al cambiar de escenario, la guía te indicará la siguiente parada.'};
  if(!target)return {state:'search',status:'Consulta la indicación',comment:'Completa la acción indicada; el objetivo aparecerá cuando esté disponible.'};
  return {state:'walk',status:context.route?'Sigue las marcas del camino':'Busca el objetivo marcado',comment:byStep[s.id]||s.reason||hints[kind(s)]};
 }
 function createTracker(){
  let oldRun=null,previous=null,shown=null,lastAction=0,noticeUntil=0,manualUntil=0;
  return {
   update(s,context){
    const {runId,time,completed}=context,k=kind(s),key=k+':'+(s.id||s.target)+':'+s.title;
    if(runId!==oldRun){oldRun=runId;previous=null;shown=null;noticeUntil=0;manualUntil=0;lastAction=time;}
    if(!previous||previous.key!==key){
     if(previous&&previous.kind===k&&completed>previous.completed){shown='¡Paso completado! '+previous.title+'. Sigue con el objetivo actual.';noticeUntil=time+6500;}
     else{shown=null;noticeUntil=0;}
     lastAction=time;manualUntil=0;
    }
    previous={key,kind:k,completed,title:s.title};
    if(context.moving)lastAction=time;
    const base=checkpoint(s,context);
    if(manualUntil>time)return {...base,comment:byStep[s.id]||s.reason||hints[k],tone:'hint'};
    if(shown&&noticeUntil>time)return {...base,comment:shown,tone:'success'};
    if(time-lastAction>20000&&!s.complete&&base.state!=='ready')return {...base,comment:context.route?'Si no sabes cómo continuar, sigue la ruta marcada o abre el cuaderno para consultar el paso.':'Activa la señal de ruta o abre el cuaderno para repasar las indicaciones.',tone:'hint'};
    return {...base,tone:'normal'};
   },
   hint(time){manualUntil=time+9500;}
  };
 }
 function clock(s,missions,total,missionMs){
  let id=kind(s);
  if(id==='campaign'||!s){id=['library','workshop','office'].find(k=>missions[k].start!==null&&missions[k].end===null)||null;}
  const m=id?missions[id]:null;
  return {name:id?labels[id]:'Desafío EI',mission:format(id?missionMs[id]:null),total:format(total),state:m?.end!==null&&m?.end!==undefined?'Completada':m?.start!==null&&m?.start!==undefined?'En curso':id?'Sin iniciar':'Tiempo total'};
 }
 return {labels,assets,kind,format,fallback,checkpoint,createTracker,clock};
})();
