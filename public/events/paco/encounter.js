const PacoEncounter=(()=>{
 const lines={
  guide:['¡Llegaste! Desde esta plaza puedes ver las tres rutas del campus.','¿Por cuál me recomiendas empezar?'],
  librarian:['¡Qué suerte que viniste! Hay un piano en esta sala que lleva días en silencio.','¿Qué le falta para volver a sonar?'],
  supervisor:['Justo a tiempo. Tenemos un pedido que no puede salir del taller.','Vamos a revisarlo juntos. ¿Qué sabemos del pedido?'],
  warehouse:['Aquí cada etiqueta cuenta una parte de la historia.','Entonces empecemos por comprobar las ubicaciones.'],
  coordinator:['Cada medalla de esta sala guarda una historia del campus.','Me gustaría ganarlas. ¿Cómo voy hasta ahora?'],
  receptionist:['¡Hola! Soy Diana. Desde aquí recibimos las solicitudes de los clientes.','Quiero saber cómo puedo ayudar al equipo.'],
  analyst:['Una buena evidencia nos dice qué ocurrió de verdad.','¿Qué datos debo comparar?'],
  executive:['Quiero conocer tu propuesta y ver cómo llegaste a ella.','Revisemos el expediente juntos.'],
  olga:['Soy Olga, de Compras. Me encargo de las reservas de material.','Quisiera comprobar las existencias contigo.'],
  caroler:['¡Por fin escucho música en la biblioteca!','¿Cantamos juntos la próxima canción?'],
  archive:['Aquí guardamos el rastro de cada solicitud.','Busquemos el registro que necesitamos.'],
  audit:['Antes de firmar, me gusta comprobar cada paso.','¿Me acompañas en la revisión?'],
  process:['Conozco el recorrido de este proceso de principio a fin.','Cuéntame cómo lo haces. Voy a tomar nota.'],
  team1:['¡Qué bien verte por aquí!','¿Cómo quedó el despacho?'],
  team2:['¡Lo conseguimos entre todos!','Me alegra haber podido ayudar.'],
  team3:['¡Ya llegaron noticias del taller!','¿Cómo les fue con el pedido?'],
  team4:['¡La mejora ya se nota en la oficina!','¿Qué cambió para el equipo?']
 };
 const name=()=>run.name||'PACO';
 const locationBadge=document.getElementById('encounterLocation');
 let speaker=null,animation=0;
 // Dialogue uses only short non-verbal audio clips from PacoSound.
 function silence(){if(typeof PacoSound!=='undefined')PacoSound.stopTalk();dlg.classList.remove('voiced')}
 function start(n){
  locationBadge.textContent=map.name;
  locationBadge.hidden=false;
  speaker=n;dlg.classList.add('first-meeting');
  const stage=document.getElementById('duet');stage.hidden=false;
  const hero=document.getElementById('duetPlayer').getContext('2d');
  hero.clearRect(0,0,400,460);hero.save();hero.translate(200,622);
  PacoApprovedPlayer.draw(hero,run.playerVariant,'down','idle',0,0,0,0,630);hero.restore();
  const npc=document.getElementById('duetNpc').getContext('2d');
  const startTime=performance.now();let previous=-1;
  const wave=now=>{
   if(speaker!==n||!dlg.open)return;
   const frame=reducedMotion?0:([0,1,2,3,2,1][Math.floor((now-startTime)/145)]||0);
   if(frame!==previous){
    npc.clearRect(0,0,400,460);CampusPeople.draw(npc,{id:n.id,x:200,y:581},frame,570);previous=frame;
   }
   if(!reducedMotion&&now-startTime<960)animation=requestAnimationFrame(wave);
  };
  wave(startTime);
 }
 function page(s,text,instant){
  const hero=s.index===1;
  dlg.classList.toggle('hero-turn',hero);
  document.getElementById('npcSpeaker').textContent=hero?name():npcName(s.n);
  document.getElementById('npcRole').textContent=hero?'Campus EI':s.n.role;
  if(!reducedMotion){
   const portrait=document.getElementById(hero?'duetPlayer':'duetNpc');
   portrait.animate([{translate:'0 6px'},{translate:'0 -3px',offset:.48},{translate:'0 0'}],{duration:440,easing:'ease-out'});
  }
  silence();
 }
 function end(){
  if(!speaker)return;
  locationBadge.hidden=true;
  speaker=null;cancelAnimationFrame(animation);silence();
  dlg.classList.remove('first-meeting','hero-turn');document.getElementById('duet').hidden=true;
 }
 return {start,page,end,silence,intro:n=>lines[n.id]||['¡Hola!','¡Qué gusto saludarte!']};
})();
