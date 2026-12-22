// Local walkthroughs. The parent application checks the signed-in reviewer.
// Neither this mode nor its fixtures have access to privileged backend actions.
const PacoReview=(()=>{
 const rooms={campus:'Campus',library:'Biblioteca · 1',library2:'Biblioteca · 2',workshop:'Taller',warehouse:'Bodega',office1:'Oficinas · 1',office2:'Oficinas · 2',office3:'Oficinas · 3',hub:'Centro de misiones'};
 const music=['Hablar con la bibliotecaria','Buscar las partituras','Tocar Noche de paz','Pedir la misión de Milo','Buscar a Milo','Pedir la misión de la manzana','Recoger el mazo','Golpear el manzano','Hablar con el cantante','Tocar Jingle Bells','Reclamar medalla'];
 let panel,mission,step;
 function switchView(mode){window.parent.postMessage({type:'paco:'+mode},location.origin)}
 function init(){
  if(!reviewerView)return;
  const button=document.getElementById('reviewOpen');button.hidden=false;
  button.onclick=()=>levelLab?open():switchView('test');
  if(!levelLab)return;
  panel=document.createElement('section');panel.id='reviewDesk';panel.hidden=true;
  panel.innerHTML='<button id="reviewContinue" style="float:right">Continuar ▶</button><small>PACO &nbsp; / &nbsp; SUPERADMINISTRADOR</small><h2>Prueba de niveles</h2><p>Explora sin afectar tu partida ni el ranking. Al recargar se borra esta prueba.</p><h3>Viajar sin perder el avance de prueba</h3><div id="reviewRooms"></div><h3>Empezar en un paso</h3><div class="review-row"><select aria-label="Misión" id="reviewMission"><option value="library">Biblioteca</option><option value="workshop">Taller</option><option value="office">Oficinas</option></select><select aria-label="Paso" id="reviewStep"></select><button id="reviewGo">Probar paso</button></div><p>Probar un paso inicia una prueba nueva con los requisitos anteriores cumplidos.</p><div class="review-row"><button id="reviewStory">Cinemática inicial</button><button id="reviewWinter">Cinemática de Navidad</button><button id="reviewFinal">Cinemática final</button><button id="reviewNormal">Mi partida real</button></div>';
  pauseDialog.prepend(panel);
  for(const [key,label]of Object.entries(rooms)){
   const b=document.createElement('button');b.textContent=label;b.dataset.room=key;
   b.onclick=()=>{run.introSeen=true;testJump(key)};
   panel.querySelector('#reviewRooms').append(b);
  }
  mission=panel.querySelector('#reviewMission');step=panel.querySelector('#reviewStep');
  mission.onchange=()=>{
   const labels=mission.value==='library'?music:mission.value==='workshop'?workshopGuideSteps.map(s=>s[3]):docSteps().map(s=>s.title);
   step.replaceChildren(...labels.map((name,i)=>new Option((i+1)+'. '+name,i)));
  };
  mission.onchange();
  panel.querySelector("#reviewContinue").onclick=()=>pauseDialog.close();
  panel.querySelector('#reviewGo').onclick=()=>start(mission.value,Number(step.value));
  panel.querySelector('#reviewStory').onclick=()=>{fresh();introStory()};
  panel.querySelector('#reviewWinter').onclick=()=>{fresh();testJump('library');run.library.song=1;playWinterFilm(()=>{resumeAfterFilm()})};
  panel.querySelector('#reviewFinal').onclick=()=>switchView('final');
  panel.querySelector('#reviewNormal').onclick=()=>switchView('normal');
  pauseDialog.addEventListener('close',()=>{if(pauseDialog.open)return;panel.hidden=true;pauseDialog.classList.remove('reviewing')});
  button.onclick=()=>{if(panel.hidden)open();else pauseDialog.close()};
  document.getElementById('practiceTools').hidden=true;
 }
 function open(){
  if(!panel)return;
  openPause();panel.hidden=false;pauseDialog.classList.add('reviewing');
  panel.querySelector('button').focus();
 }
 function fresh(){
  const {name,playerVariant,avatar}=run;
  resetTestRun();Object.assign(run,{name,playerVariant,avatar,introSeen:true});celebration=null;
 }
 function start(id,i){
  if(!levelLab||transition)return;
  fresh();if(i>0)startMission(id);
  let destination;
  if(id==='library'){
   const lib=run.library;lib.guide=i>=1;
   if(i>=2)Object.assign(lib.search,{books:2,bench:2});
   if(i>=3)lib.song=1;
   lib.errands.cat=i>=5?3:i>=4?1:0;
   lib.errands.apple=i>=8?3:i>=6?1:0;
   lib.appleStage=i>=8?2:i>=7?1:0;
   if(i>=9)lib.search.box=2;
   if(i===10)Object.assign(lib,{music:true,reading:true,fragments:true,song:2});
   destination=['library','library','library','campus','library2','library','workshop','campus','library','library','hub'][i];
  }else if(id==='workshop'){
   log.started=i>0;log.scanner=i>0;
   for(const [key]of workshopGuideSteps.slice(0,Math.min(i,7))){
    log.found.add(key);
    for(const item of workshopStock[key]||[])log.scans.push(item.id);
   }
   log.reconciled=i>7;log.cargo=workshopUnits.slice(0,i>=10?6:i===9?4:0);
   log.picked=i>10;if(log.picked)log.packed=workshopUnits.slice();
   log.sealed=i>11;log.label=i>12;log.loaded=i>13;log.done=i>14;
   destination=workshopGuideSteps[i][1];
  }else{
   const q=processTemplates[0];
   if(i)Object.assign(office,{process:q.id,seed:30,started:true,interview:i>1,record:i>2,verified:i>7,action:i>8,reviewed:i>9,done:i>10});
   for(const [k,name,station]of [[0,'initial',q.station],[1,'final',q.photo2]]){
    if(i>3+k*2)office.photos.push({id:name,station});
    if(i>4+k*2)office.times.push({id:name,seconds:60*docCase().minutes[k]});
   }
   if(i>8)Object.assign(office,{order:q.steps.map((_,j)=>j),fields:Object.fromEntries(docFields(q).map(([k,,v])=>[k,v])),document:{code:'DOC-130',version:1,process:q.id}});
   destination=docSteps()[i].scene;
  }
  if(destination==='hub')run.missions[id].end=now();
  testJump(destination);updateJournal();
 }
 return {init,open};
})();
