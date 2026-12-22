
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const [chrome,url]=process.argv.slice(2);
if(!chrome||!url)throw Error('Usage: record-paco-campaign.mjs chrome localUrl');
const outDir=resolve('paco-tutorial');await mkdir(outDir,{recursive:true});
const work=await mkdtemp(join(tmpdir(),'paco-capture-'));
let chromeProc;
let ws,cdp,rec=false,frames=[],failure=null,report={mode:'QA; real mission interactions, optional short walks and direct scene cuts; no ranking',media:'Original approved Canva videos; opening, winter and ending must play fully; no substitute',completed:null,notes:[]};
try{
 let tabs,chromeLog='';
 for(let attempt=0;attempt<3&&!tabs;attempt++){
  const profile=join(work,'profile-'+attempt);let launchError=null;
  chromeProc=spawn(chrome,['--headless=new','--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu','--no-first-run','--no-default-browser-check','--autoplay-policy=no-user-gesture-required','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1920,1080','about:blank'],{stdio:['ignore','pipe','pipe']});
  chromeProc.on('error',e=>{launchError=e;chromeLog+=String(e)+'\n'});
  for(const stream of [chromeProc.stdout,chromeProc.stderr])stream?.on('data',b=>{chromeLog=(chromeLog+b.toString()).slice(-20000)});
  for(let i=0;i<240&&!launchError&&chromeProc.exitCode===null;i++){
   try{const port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port){const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(2000)});if(response.ok){const list=await response.json();if(list.some(x=>x.type==='page')){tabs=list;break}}}}catch{}
   await sleep(250)
  }
  if(!tabs){console.error('Chrome launch attempt '+(attempt+1)+' failed. Exit: '+chromeProc.exitCode+'\n'+chromeLog);chromeProc.kill();await sleep(2000)}
 }
 if(!tabs)throw Error('Chrome failed to expose DevTools after 3 attempts: '+chromeLog.slice(-4000));
 const page=tabs.find(x=>x.type==='page');ws=new WebSocket(page.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true})});
 let seq=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Page.screencastFrame'){
  if(rec&&m.params.data){const time=m.params.metadata.timestamp??Date.now()/1000;const last=frames.at(-1);if(!last||time-last.time>=.065){const file=join(work,'frame-'+String(frames.length).padStart(6,'0')+'.jpg');writeFileSync(file,Buffer.from(m.params.data,'base64'));frames.push({file,time})}}
  cdp('Page.screencastFrameAck',{sessionId:m.params.sessionId}).catch(()=>{});return
 }const cb=pending.get(m.id);if(!cb)return;pending.delete(m.id);clearTimeout(cb.timer);m.error?cb.reject(Error(m.error.message)):cb.resolve(m.result)});
 cdp=(method,params={},timeout=1200000)=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{pending.delete(id);reject(Error('Timeout '+method))},timeout);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))});
 const ev=async expression=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
 await cdp('Page.enable');await cdp('Runtime.enable');await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});rec=true;
 await cdp('Page.startScreencast',{format:'jpeg',quality:80,maxWidth:1920,maxHeight:1080,everyNthFrame:3});
 await cdp('Page.navigate',{url:url+'?qa=1&launch=1&cinemaAudit=1'});
 for(let i=0;i<300;i++){const ready=await ev("document.body?.dataset.gameReady||''").catch(()=>null);if(ready==='true')break;if(ready==='error')throw Error(await ev("document.getElementById('message')?.textContent"));if(i===299)throw Error('Game loading timed out');await sleep(100)}
 await sleep(4700);await ev("document.getElementById('pacoNew').click();document.getElementById('pacoNewName').value='PACO QA';document.getElementById('pacoNewVariant').value='4';document.getElementById('pacoNewVariant').dispatchEvent(new Event('change'))");await sleep(2600);
 await ev("document.getElementById('pacoNewPose').value='walk';document.getElementById('pacoNewPose').dispatchEvent(new Event('change'))");await sleep(2200);
 await ev("document.getElementById('pacoNewForm').requestSubmit()");await sleep(1200);
 const movieCheck=async(label)=>ev(`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),v=document.querySelector('video.paco-cinematic-video');if(!v)throw Error('Missing approved film: '+${JSON.stringify(label)});for(let i=0;i<100&&v.readyState<2&&!v.error;i++)await wait(100);if(v.error||!v.duration||!Number.isFinite(v.duration))throw Error('Unavailable approved film: '+${JSON.stringify(label)});const duration=v.duration,src=v.currentSrc;await v.play();const started=(performance.timeOrigin+performance.now())/1000-v.currentTime;let max=0;for(let i=0;i<600&&v.isConnected;i++){max=Math.max(max,v.currentTime);await wait(100)}if(v.isConnected)throw Error('Film did not finish');if(max<duration-.75)throw Error('Film stopped early');return {label:${JSON.stringify(label)},duration,max,src,started}})()`);
 report.opening=await movieCheck('Opening');await sleep(1500);
 const campaign=await ev(`(async()=>{
 const t=window.pacoTest,out=[],warnings=[],films=[],routes=[];
 const beat=ms=>new Promise(r=>setTimeout(r,Math.max(300,(ms||600)*1.3)));
 const check=(condition,label)=>{if(!condition)warnings.push(label);else out.push(label)};
 const dialog=document.getElementById('missionDialog');
 const close=()=>{if(dialog.open)dialog.close()};
 const choose=async text=>{await beat(900);const skip=document.getElementById('npcSkip');if(!document.getElementById('npcDialogueNav').hidden&&!skip.hidden){skip.click();await beat(250)}const b=[...document.querySelectorAll('#logOptions button')].find(x=>x.textContent.includes(text));if(!b)throw Error('Option unavailable: '+text+' / '+document.getElementById('missionTitle').textContent);b.click();await beat(1200)};
 // Use the game's own point-and-click pathfinder, collision and walking animations.
 const walk=async(x,y,label)=>{if(Math.hypot(t.player.x-x,t.player.y-y)<8)return true;const path=PacoClick.groundPath({x,y});if(!path||path.reduce((a,p,i)=>i?a+Math.hypot(p.x-path[i-1].x,p.y-path[i-1].y):a,0)>230)return false;const ok=PacoClick.request({x,y},false);if(!ok){warnings.push('Could not walk to '+label);return false}for(let i=0;i<70&&PacoClick.active;i++)await new Promise(r=>setTimeout(r,100));PacoClick.cancel();const reached=Math.hypot(t.player.x-x,t.player.y-y)<18;routes.push({scene:t.scene,label,reached});if(!reached)warnings.push('Route incomplete '+label);return reached};
 const anchor=async(id,npc=false)=>{const list=PacoClick.anchors({id,npc});if(!list.length)return false;for(const p of list){if(PacoClick.groundPath(p)&&await walk(p.x,p.y,id)){t.player.dir=p.face||'up';await beat(350);return true}}return false};
 const transitionDone=async(dest)=>{for(let i=0;i<150&&t.transition;i++)await new Promise(r=>setTimeout(r,100));if(t.scene!==dest)throw Error('Transition failed: '+dest);await beat(500)};
 const film=async(label)=>{const v=document.querySelector('video.paco-cinematic-video');if(!v)throw Error('Missing approved film: '+label);for(let i=0;i<100&&v.readyState<2&&!v.error;i++)await new Promise(r=>setTimeout(r,100));if(v.error||!Number.isFinite(v.duration))throw Error('Unavailable approved film: '+label);const duration=v.duration,src=v.currentSrc;await v.play();const started=(performance.timeOrigin+performance.now())/1000-v.currentTime;let max=0;for(let i=0;i<600&&v.isConnected;i++){max=Math.max(max,v.currentTime);await new Promise(r=>setTimeout(r,100))}if(v.isConnected||max<duration-.75)throw Error('Film did not finish: '+label);films.push({label,duration,max,src,started});await beat(1000)};
 const jump=async dest=>{close();if(t.scene!==dest){
   const id=t.scene==='campus'?{library:'biblioteca',workshop:'taller',office1:'oficinas',hub:'centro'}[dest]:dest==='campus'?'salida':null;
   let moved=false;
   if(id){const a=PacoClick.anchors({id})[0];if(a){if(!await walk(a.x,a.y,id))t.setPlayer(a.x,a.y,a.face||'up');beginTransition(dest);if(t.transition){await transitionDone(dest);moved=true}}}
   if(!moved){routes.push({scene:t.scene,dest,cut:true});t.changeScene(dest);t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);t.render();await beat(800)}
   }await beat(800);if(document.querySelector('video.paco-cinematic-video'))await film('Winter transition');
 };
 const visit=async(id,fn)=>{close();const z=t.map.interactions.find(x=>x.id===id);if(!z)throw Error('Interaction missing: '+id);const a=PacoClick.anchors({id})[0];if(a&&!await walk(a.x,a.y,id)){t.setPlayer(a.x,a.y,a.face||'up');t.render();await beat(400)}fn(z);await beat(1100)};
 try{
     await jump('library');await visit('piano',t.libraryChallenge);check(document.getElementById('pianoKeys').hidden,'piano locked before mission');await choose('Aceptar misión');close();
    const approachActor=async(id)=>{close();const n=t.sceneNPCs().find(n=>n.id===id);check(!!n,id+' present');let found=false;for(let r=22;r<=n.talkRadius&&!found;r+=4)for(let k=0;k<24&&!found;k++){const x=Math.round(n.x+r*Math.cos(k*Math.PI/12)),y=Math.round(n.y+r*Math.sin(k*Math.PI/12));if(t.isBlocked(x,y))continue;t.setPlayer(x,y,'up');if(t.zone()?.npc?.id===id)found=true}check(found,id+' reachable');t.render();await beat(550);t.interact();await beat(1200)};
    await jump('library');check(!t.sceneNPCs().some(n=>n.id==='caroler'),'caroler initially hidden');close();
    const approach=async(p)=>{close();const z=t.map.interactions.find(q=>q.id===p.zone);if(!z)throw Error('Missing authored interaction '+p.zone);let found=false;
      for(let y=z.y+3;y<z.y+z.h-2&&!found;y+=4)for(let x=z.x+3;x<z.x+z.w-2&&!found;x+=4){
        if(t.isBlocked(x,y)||p.kind==='bench'&&Math.abs(x-(p.x+p.dx))<28&&Math.abs(y-p.y)<18)continue;
        t.setPlayer(x,y,'up');if(t.zone()?.id===p.zone)found=true;
      }
      check(found,'walkable interaction '+p.id);t.render();await beat(550);t.interact();await beat(550);
    };
    for(const [id,action] of [['books','Desplazar los libros'],['bench','Correr el banquito']]){
      const p=t.libraryProps.find(p=>p.id===id);await jump(p.scene);
      check(p.kind!=='books'||t.map.collisions.some(o=>o.id==='mesa_libros'&&p.x>=o.points[0][0]&&p.x+p.dx<=o.points[1][0]&&p.y>o.points[0][1]&&p.y<o.points[2][1]),'books supported by table '+id);
      await approach(p);check(!!document.querySelector('.mission-inspection canvas'),'V74 original sprite inspection '+id);await choose('Ver pista');check(document.querySelector('.ws-guide-list li.current'),'library hint opens contextual objective list');close();await approach(p);await choose(action);await new Promise(r=>setTimeout(r,850));check(t.propState(p)===1&&Math.abs(t.propPosition(p).x-(p.x+p.dx))<1,'object examined and score revealed '+id);
      if(p.kind==='bench')check(t.libraryPropBlocked(p.x+p.dx,p.y)&&!t.libraryPropBlocked(p.x,p.y),'stool collision follows motion');
      if(p.kind==='books')check(!t.libraryPropBlocked(p.x,p.y)&&t.isBlocked(p.x,p.y),'table supplies collision without a floor obstacle');
      await approach(p);check(document.querySelector('.mission-inspection-caption')?.textContent.includes('HALLAZGO'),'V74 revealed score inspection '+id);await choose('Recoger partitura');check(t.propState(p)===2,'score collected '+id);check(dialog.classList.contains('score-acquired'),'score reveal '+id);close();
    }
    await jump('library');check(t.pianoAvailable()&&!t.sceneNPCs().some(n=>n.id==='caroler'),'two scores unlock first piano only');await visit('piano',t.libraryChallenge);check(t.carols[0].notes.length>=40,'extended first melody');for(const c of t.carols){check(c.notes.length===c.beats.length&&c.notes.length===c.harmony.length&&c.beats.every(b=>b>0)&&new Set(c.beats).size>2,'score rhythm and harmony aligned '+c.name);const tl=t.concertTimeline(c,t.pianoManualCount(c));check(tl.events.length===c.notes.length-t.pianoManualCount(c)&&tl.events.every((e,i)=>i===0||e.offset>tl.events[i-1].offset)&&tl.duration>5,'timed concert '+c.name)}check(!document.getElementById('pianoSheetPanel').hidden&&document.querySelectorAll('.piano-note').length===t.carols[0].notes.length,'full score beside piano');check(!document.getElementById('concertStatus').hidden&&document.querySelectorAll('.piano-note small').length===t.carols[0].notes.length,'concert status and rhythm labels');for(const i of t.carols[0].notes.slice(0,t.pianoManualCount(t.carols[0]))){document.getElementById('pianoKeys').children[i].click();await beat(85)}check(t.pianoPlaying()&&[...document.getElementById('pianoKeys').children].every(b=>b.disabled),'first half triggers locked automatic performance');for(let wait=0;t.pianoPlaying()&&wait<240;wait++)await new Promise(r=>setTimeout(r,100));check(!t.pianoPlaying()&&document.getElementById('pianoSheetPanel').hidden,'automatic performance completes and hides score');check(t.progress.library.song===1&&t.christmasLit()&&!t.pianoAvailable()&&!t.sceneNPCs().some(n=>n.id==='caroler'),'first carol unlocks errands not singer');if(t.scene!=='library'||!document.querySelector('video.paco-cinematic-video'))throw Error('Winter movie must begin inside the library immediately after the concert');await film('Winter transition');if(!document.getElementById('missionTitle').textContent.includes('Noche de paz'))throw Error('Missing post-concert guide');close();
    await jump('campus');await beat(850);if(document.querySelector('video.paco-cinematic-video')||effectiveSeason()!=='winter')throw Error('Campus must already be snowy without replaying the winter film');check(!t.sceneNPCs().some(n=>n.item),'items hidden before requests');await approachActor('guide');await choose('Buscar a Milo');close();check(activeGuideDestination()?.id==='biblioteca','Milo route enters library');await jump('library');check(activeGuideDestination()?.id==='library_up','Milo route uses stairs');const up=t.map.interactions.find(z=>z.id==='library_up');const goStair=z=>{for(let y=z.y-40;y<=z.y+z.h+40;y+=4)for(let x=z.x-40;x<=z.x+z.w+40;x+=4){if(t.isBlocked(x,y))continue;t.setPlayer(x,y,'up');if(t.zone()?.id===z.id){t.interact();return true}}return false};check(goStair(up),'library stairs reachable');for(let i=0;i<80&&t.transition;i++)await new Promise(r=>setTimeout(r,100));check(t.scene==='library2'&&!t.isBlocked(t.player.x,t.player.y),'upper library accessible');await approachActor('quest_cat');await choose('Llamar a Milo');close();check(t.errand('cat')===2&&!t.sceneNPCs().some(n=>n.id==='quest_cat'),'cat follows after pickup');const down=t.map.interactions.find(z=>z.id==='library_down');check(goStair(down),'return stairs reachable');for(let i=0;i<80&&t.transition;i++)await new Promise(r=>setTimeout(r,100));check(t.scene==='library'&&!t.isBlocked(t.player.x,t.player.y),'safe return with Milo');await jump('campus');await approachActor('guide');await choose('Devolver a Milo');close();check(t.errand('cat')===3&&!t.carolerUnlocked(),'one errand insufficient');
    await jump('library');await approachActor('librarian');await choose('Buscar la manzana');close();await jump('campus');check(activeGuideDestination()?.id==='taller','apple route includes hammer');check(!t.sceneNPCs().some(n=>n.id==='quest_apple'),'fruit not collectible on tree');await approachActor('quest_tree');check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Golpear')),'tree locked without hammer');close();check(!t.sceneNPCs().some(n=>n.id==='quest_hammer'),'no loose hammer on campus');await jump('workshop');await approachActor('supervisor');await choose('Pedir mazo');close();check(t.appleStage()===1,'Camilo hands over hammer');await jump('campus');await approachActor('quest_tree');check(!t.canStrikeTree()&&![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Golpear')),'cannot strike from wrong position');close();const strike=t.sceneNPCs().find(n=>n.id==='quest_tree');t.setPlayer(strike.x,strike.y,'up');check(t.canStrikeTree()&&strike.y>=486,'reachable lateral position below canopy');t.render();t.interact();await choose('Golpear el árbol');check(t.hammerBusy(),'strike animation active');await new Promise(r=>setTimeout(r,1900));check(t.appleStage()===2&&!t.hammerBusy()&&!t.sceneNPCs().some(n=>n.id==='quest_tree'),'strike completes fruit fall');await approachActor('quest_apple');await choose('Recoger manzana');close();await jump('library');await approachActor('librarian');await choose('Entregar manzana');close();check(t.carolerUnlocked()&&!t.pianoAvailable(),'both errands unlock singer, not final piano');await approachActor('caroler');await choose('Pedir la partitura');check(t.propState(t.libraryProps[2])===2&&dialog.classList.contains('score-acquired'),'third score handed over by caroler');close();await approachActor('caroler');check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Pedir la partitura')),'caroler does not duplicate reward');close();
    await jump('library');
    check(t.progress.library.reading&&t.pianoAvailable(),'all three scores unlock final piano');await visit('piano',t.libraryChallenge);check(t.carols[1].notes.length>=40,'extended second melody');check(document.querySelectorAll('.piano-note').length===t.carols[1].notes.length,'third score visible');for(const i of t.carols[1].notes.slice(0,t.pianoManualCount(t.carols[1]))){document.getElementById('pianoKeys').children[i].click();await beat(85)}check(t.pianoPlaying(),'final automatic performance');for(let wait=0;t.pianoPlaying()&&wait<240;wait++)await new Promise(r=>setTimeout(r,100));check(!t.pianoPlaying()&&t.progress.missions.library.end!==null,'library mission completed');await beat(1200);close();await new Promise(r=>setTimeout(r,250));check(document.getElementById('journalSummary').textContent.includes('1 de 3'),'journal reflects completed library mission');
    await jump('office1');t.talkStory(t.npcList.find(n=>n.id==='receptionist'));document.getElementById('npcSkip').click();
    check(document.getElementById('missionBody').tabIndex===0&&document.activeElement===document.getElementById('missionBody'),'full dialogue transcript keyboard-scrollable');
    check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Registrar información de venta'),'Diana cannot register before Camilo and reader');
    check([...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Consultar documentación de procesos'),'independent office mission remains available');
    await choose('Buscar a Camilo y el lector');close();
    check(!t.log.found.has('diana')&&!t.log.scanner&&t.workshopGuideStep().id==='camilo','early sales visit routes to Camilo without granting progress');
    check(t.workshopGuideDestination().id==='salida','early sales route exits offices toward workshop');
    await jump('workshop');await visit('log_dispatch',t.workshopInteract);check(!t.log.done,'dispatch initially blocked');close();await visit('log_pc',t.workshopInteract);await choose('Consultar orden');close();await jump('warehouse');await visit('log_a01',t.workshopInteract);check(!t.log.found.has('a01'),'scanner required');close();await jump('workshop');t.talkStory(t.npcList.find(n=>n.id==='supervisor'));check(dialog.classList.contains('npc-cinematic')&&!document.getElementById('npcDialogueNav').hidden&&document.getElementById('npcSpeaker').textContent==='Camilo','Camilo cinematic dialogue');check(document.getElementById('logOptions').hidden,'choices wait until conversation read');document.getElementById('npcSkip').click();
    const camilo=t.npcList.find(n=>n.id==='supervisor');
    const bodyColor=()=>getComputedStyle(document.getElementById('missionBody')).color;
    check(document.getElementById('missionBody').textContent.includes('Herramientas'),'Camilo explains exact pickup location');
    await choose('Registrar novedad logística');
    check(!t.log.scanner&&t.log.found.has('camilo'),'order does not grant inventory');
    check(dialog.classList.contains('npc-cinematic'),'Camilo explains follow-up in character');
    check(t.workshopGuideStep().id==='reader'&&!document.getElementById('wsDialogInstruction').hidden,'clear next step after Camilo');
    close();t.talkStory(camilo);
    check(!dialog.classList.contains('first-meeting')&&bodyColor()==='rgb(9, 38, 83)','dark text on light repeat dialogue');
    close();check(t.workshopGuideDestination().id==='log_tools','guide points to tool bench');
    const tools=t.map.interactions.find(z=>z.id==='log_tools');
    t.setPlayer(tools.x+tools.w/2,tools.y+tools.h,'up');
    check(t.zone()?.id==='log_tools','tool bench reachable in game');
    t.interact();
    const pickup=document.querySelector('#workshopPanel .ws-primary');
    check(pickup?.textContent==='Recoger lector','physical scanner pickup');
    close();check(!t.log.scanner,'closing pickup does not grant equipment');
    t.interact();document.querySelector('#workshopPanel .ws-primary').click();
    check(t.log.scanner&&t.workshopGuideStep().id==='diana','scanner acquired before sales');
    check(document.querySelector('#journalInventory .owned[aria-label^="Lector"]'),'scanner in backpack');
    close();
    check(t.workshopGuideDestination().id==='salida','guide routes to workshop exit');await jump('campus');check(t.workshopGuideDestination().id==='oficinas','guide routes to offices entrance');await jump('warehouse');await visit('log_b02',t.workshopInteract);check(!t.log.found.has('b02'),'reserve locked before authorization');close();await jump('office1');t.talkStory(t.npcList.find(n=>n.id==='receptionist'));check(document.getElementById('npcSpeaker').textContent==='Diana','Diana cinematic speaker');await choose('Registrar información de venta');close();check(t.workshopGuideStep().id==='olga'&&t.workshopGuideDestination().id==='office_elevator','guide points to elevator for Olga');await jump('office2');check(t.workshopGuideDestination().id==='olga','guide identifies Olga on floor two');t.talkStory(t.npcList.find(n=>n.id==='olga'));check(document.getElementById('npcSpeaker').textContent==='Olga','Olga cinematic speaker');await choose('Autorizar búsqueda');close();check(t.workshopGuideDestination().id==='office_elevator','guide routes back to floor one');
    await jump('warehouse');await visit('log_b02',t.workshopInteract);
    check(!t.log.found.has('b02')&&!document.querySelector('.ws-scan-card'),'B-02 cannot be scanned before reception and previous locations');
    close();await visit('log_a02',t.workshopInteract);
    check(!t.log.found.has('a02')&&!document.querySelector('.ws-scan-card'),'A-02 cannot be scanned before reception and A-01');close();
    await jump('workshop');check(t.workshopGuideStep().id==='recepcion'&&t.workshopGuideDestination().id==='log_recepcion','single next scan destination');t.render();check(!document.getElementById('workshopGuide').hidden,'objective card visible');document.getElementById('wsGuideHelp').click();check(document.querySelectorAll('.ws-guide-list li').length===17,'full guide including reader pickup');close();
    const settle=async(ms=1100)=>{await beat(ms)};
    for(const z of ['log_recepcion','log_a01','log_a02','log_b02']){
      if(z==='log_a01'){
        check(t.workshopGuideDestination().id==='enter_stock','guide points to warehouse');
        t.setPlayer(704,286,'up');t.interact();
        for(let i=0;i<50&&t.transition;i++)await settle(80);
        check(!t.transition&&t.player.dir==='up'&&t.player.x===704&&t.player.y===817,'north crossing finishes at warehouse threshold');
        check(t.scene==='warehouse'&&!t.isBlocked(t.player.x,t.player.y),'warehouse door and arrival');
      }
      await visit(z,t.workshopInteract);for(const b of [...document.querySelectorAll('.ws-scan-card .ws-button')]){b.click();await settle()}check(t.log.found.has(z.slice(4)),'scan evidence '+z);check(!document.querySelector('.ws-unit'),'cannot pick before reconcile');close()}
    await visit('log_plan',t.workshopInteract);document.getElementById('wsValidate').click();check(!t.log.reconciled,'wrong quantities rejected');for(let i=0;i<6;i++)document.querySelector('[data-count="free-plus"]').click();for(let i=0;i<2;i++)document.querySelector('[data-count="hold-plus"]').click();document.getElementById('wsValidate').click();await beat(850);check(t.log.reconciled,'correct stock reconciliation');check(t.workshopGuideStep().id==='pick-a','guide points to collection A-01');close();
    for(const z of ['log_a01','log_b02']){await visit(z,t.workshopInteract);while(document.querySelector('.ws-unit:not(:disabled)'))document.querySelector('.ws-unit:not(:disabled)').click();close()}check(t.log.cargo.length===6&&new Set(t.log.cargo).size===6,'six unique released units picked');check(t.workshopGuideStep().id==='pack','guide unlocks packing');check(t.workshopGuideDestination().id==='leave_stock','return route after picking');
    t.setPlayer(704,817,'down');t.interact();
    for(let i=0;i<50&&t.transition;i++)await settle(80);
    check(!t.transition&&t.player.dir==='down'&&t.player.x===704&&t.player.y===311&&!t.isBlocked(t.player.x,t.player.y),'south crossing finishes clear of the shutter');
    check(t.scene==='workshop'&&t.log.cargo.length===6,'cargo returns through warehouse door');
    await visit('log_recepcion',t.workshopInteract);check(!document.querySelector('.ws-unit'),'quarantine cannot be picked');close();
    await visit('log_pick',t.workshopInteract);check(document.getElementById('wsSeal').disabled,'seal locked until packed');while(document.querySelector('.ws-slot:not(:disabled)'))document.querySelector('.ws-slot:not(:disabled)').click();check(t.log.picked&&t.log.packed.length===6,'six units packed');document.getElementById('wsSeal').click();await settle();check(t.log.sealed,'box sealed');check(t.workshopGuideStep().id==='label','guide points to printing');document.getElementById('wsPrint').click();await settle();check(t.log.label,'label printed');close();await visit('log_dispatch',t.workshopInteract);check(document.getElementById('wsDispatch').disabled,'dispatch locked until loading');document.getElementById('wsLoad').click();await settle();check(t.log.loaded,'truck loaded');document.getElementById('wsDispatch').click();await settle(1700);check(t.progress.missions.workshop.end!==null,'logistics mission completed');check(t.workshopGuideStep().id==='reward','guide points to medal');check(t.sceneNPCs().some(n=>n.celebration==='workshop'),'workshop celebration team appears');close();
    await jump('office1');await visit('office_reception',t.officeInteract);check(document.querySelectorAll('[data-process]').length===4&&document.querySelectorAll('.doc-kit .doc-icon').length===4,'four selectable processes and field kit');for(const p of t.processTemplates){const zones=t.scenes['office'+p.floor];check(!!zones&&p.steps.length===5&&new Set([p.station,p.record,p.photo2]).size===3,'distinct procedural stations '+p.id)}document.querySelector('[data-process="service"]').click();close();check(t.office.process==='service'&&t.docStep().id==='interview','selected process and next objective');await visit('office_service',t.officeInteract);
    check(document.getElementById('docInterview').disabled,'interview requires questions');
    document.querySelectorAll('.interview-question')[1].click();close();await visit('office_service',t.officeInteract);
    check(document.querySelectorAll('.interview-question:disabled').length===1,'interview resumes after closing');
    document.querySelectorAll('.interview-question:not(:disabled)').forEach(b=>b.click());
    document.getElementById('docInterview').click();check(document.querySelector('.mission-evidence-kit progress')?.value===1,'V74 interview updates evidence notebook');check(t.office.interview,'interview recorded');close();await visit('office_archive',t.officeInteract);document.getElementById('docRecord').click();close();
    for(const z of ['office_service','office_support']){await visit(z,t.officeInteract);document.getElementById('docCapture').click();close();await visit(z,t.officeInteract);document.getElementById('docStartTime').click();await settle(1000);check(!document.getElementById('docStop').disabled,'simulated observation finishes');document.getElementById('docStop').click();check(document.querySelector('.mission-evidence-kit progress')?.value===2+t.office.photos.length+t.office.times.length,'V74 evidence notebook reflects captured items');close()}check(t.office.photos.length===2&&t.office.times.length===2,'photo and timing evidence');
    for(const [n,via] of [[3,'office_elevator'],[2,'office_stairs'],[3,'office_stairs'],[2,'office_elevator']]){
      const gate=t.map.interactions.find(z=>z.id===via);
      t.setPlayer(gate.x+gate.w/2,gate.y+gate.h/2,'up');
      t.travelFloor(n,via);
      check(t.transition?.officeRide&&t.transition.lift===(via==='office_elevator'),'office ride starts '+via+' to '+n);
      for(let i=0;i<80&&t.transition;i++)await settle(80);
      check(t.scene==='office'+n&&!t.transition&&t.zone()?.id===via&&!t.isBlocked(t.player.x,t.player.y),'safe office arrival '+via+' to '+n);
    }
    await jump('office2');await visit('office_improvement',t.officeInteract);check(!document.getElementById('docGenerate'),'design locked before verification');close();await visit('office_quality',t.officeInteract);document.querySelector('[data-verify="'+String(!t.docCase().gap)+'"]').click();check(!t.office.verified,'incorrect verification rejected');document.querySelector('[data-verify="'+String(t.docCase().gap)+'"]').click();close();await visit('office_improvement',t.officeInteract);document.getElementById('docGenerate').click();check(!t.office.action,'incomplete draft rejected');for(let i=0;i<5;i++)document.querySelector('[data-activity="'+i+'"]').click();const q=t.processTemplates.find(p=>p.id===t.office.process);for(const [key,value] of [['objective',q.objective],['scope',q.scope],['input',q.input],['output',q.output],['control',q.control]]){const sel=document.querySelector('[data-field="'+key+'"]');sel.value=value;sel.dispatchEvent(new Event('change'))}document.getElementById('docGenerate').click();check(t.docReady(),'complete draft generated');const dossier=document.querySelector('.doc-paper .doc-pairs dd');check(dossier&&getComputedStyle(dossier).color==='rgb(57, 42, 27)'&&getComputedStyle(dossier).backgroundColor==='rgb(248, 239, 217)','dossier has dark ink on cream paper');close();await jump('office3');await visit('office_strategy',t.officeInteract);check(!document.getElementById('docApprove'),'approval locked before review');await choose('Ver expediente');check(document.querySelector('.doc-route')?.textContent.includes('Ascensor · piso 2'),'dossier explains route to technical review');document.getElementById('docFollowRoute').click();check(!dialog.open,'route button returns to exploration');await jump('office2');await visit('office_audit',t.officeInteract);document.getElementById('docReview').click();check(t.office.reviewed,'technical review');close();await jump('office3');await visit('office_strategy',t.officeInteract);document.getElementById('docApprove').click();await beat(1200);check(t.progress.missions.office.end!==null,'office mission completed');check(t.sceneNPCs().some(n=>n.celebration==='office'),'office celebration team appears');close();

 await jump('hub');
 for(const id of ['library','workshop','office']){await visit('hub_'+id,t.hubInteract);await choose('Reclamar medalla');await beat(1100);close()}
 await visit('hub_grand',t.hubInteract);await choose('Reclamar trofeo');await film('Finale');
 await beat(5000);
 if(!films.some(f=>f.label==='Winter transition'))throw Error('Winter cinematic was not observed');
 if(!document.getElementById('missionTitle').textContent.includes('Felicitaciones, PACO QA'))throw Error('Missing personalized congratulations');
 const actions=[...document.querySelectorAll('#logOptions button')].map(b=>b.textContent);
 if(!actions.includes('Seguir explorando')||!actions.includes('Terminar aventura'))throw Error('Final choices unavailable');
 await choose('Terminar aventura');
 if(!document.getElementById('pacoLaunch').open)throw Error('Final choice did not return to the title screen');
 out.push('Personalized finale and return to title confirmed');
 }catch(e){return {out,warnings,films,routes,error:e.message,completed:Object.fromEntries(Object.entries(t.progress.missions).map(([k,v])=>[k,v.end!==null])),grand:t.progress.grandClaimed}}
 return {out,warnings,films,routes,completed:Object.fromEntries(Object.entries(t.progress.missions).map(([k,v])=>[k,v.end!==null])),grand:t.progress.grandClaimed}
 })()`);
 report={...report,...campaign};console.log(JSON.stringify(report,null,2));
 if(campaign.error||!campaign.grand||!Object.values(campaign.completed).every(Boolean))failure=campaign.error||'Not all missions completed';
 await sleep(2000);
}catch(e){failure=e.stack||e.message;console.error(failure)}
finally{
 rec=false;if(cdp)await cdp('Page.stopScreencast').catch(()=>{});if(ws)ws.close();chromeProc?.kill();
 report.frames=frames.length;report.error=failure||report.error||null;
 await writeFile(join(outDir,'validacion.json'),JSON.stringify(report,null,2));
 if(frames.length>2){
  const lines=[];for(let i=0;i<frames.length;i++){const duration=i+1<frames.length?Math.min(2,Math.max(.055,frames[i+1].time-frames[i].time)):.3;lines.push("file '"+frames[i].file+"'",'duration '+duration.toFixed(4))}lines.push("file '"+frames.at(-1).file+"'");
  const list=join(work,'frames.txt');await writeFile(list,lines.join('\n'));
  // Full normal-speed playback, including unskipped approved cinematic scenes.
  const audioMarks=[report.opening,...(report.films||[])].filter(x=>x?.started);const audioArgs=[];for(const x of audioMarks)audioArgs.push('-i',resolve('public/events/paco/assets/films',new URL(x.src).pathname.split('/').pop()));const delay=audioMarks.map((x,i)=>'['+(i+1)+':a]adelay='+Math.max(0,Math.round((x.started-frames[0].time)*1000))+':all=1[a'+i+']').join(';');const mix=audioMarks.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+audioMarks.length+':normalize=0,apad[aout]';const audioMap=audioMarks.length?['-filter_complex',delay+';'+mix,'-map','0:v','-map','[aout]','-c:a','aac','-b:a','160k','-shortest']:[];const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,...audioArgs,'-vf','scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30','-c:v','libx264','-preset','ultrafast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',...audioMap,join(outDir,'PACO_tutorial_completo.mp4')],{stdio:'inherit'});if(result.status!==0){console.error('MP4 encoding failed:',result.error?.message||result.status);process.exitCode=1}
 }
 await rm(work,{recursive:true,force:true});
 if(failure)process.exitCode=1;
}
