import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const [chrome, base] = process.argv.slice(2)
assert(chrome && base, 'Chrome path and preview origin required')
const dir = await mkdtemp(join(tmpdir(),'paco-ci-'))
const proc = spawn(chrome, ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+dir,'--window-size=1440,900','about:blank'], {stdio:'ignore'})
let ws
try {
  let port
  for(let i=0;i<100;i++){
    try {port=Number((await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]);if(port)break}catch{}
    await sleep(100)
  }
  assert(port,'Chrome debugging port unavailable')
  const pages = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()
  const page = pages.find(x=>x.type==='page')
  assert(page?.webSocketDebuggerUrl,'Chrome page target unavailable')
  ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((res,rej)=>{ws.addEventListener('open',res,{once:true});ws.addEventListener('error',rej,{once:true})})
  let seq=0
  const callbacks=new Map()
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data);const p=callbacks.get(m.id);if(!p)return;callbacks.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)})
  const cdp=(method,params={},timeoutMs=100000)=>new Promise((resolve,reject)=>{const id=++seq;const timer=setTimeout(()=>{callbacks.delete(id);reject(Error('CDP timeout: '+method))},timeoutMs);callbacks.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}))})
  const evaluate=async(expression,timeoutMs)=>{const r=await cdp('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},timeoutMs);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value}
  const load=async(url)=>{await cdp('Page.navigate',{url});for(let i=0;i<160;i++){const ready=await evaluate("location.href === "+JSON.stringify(url)+" ? document.body?.dataset.gameReady || '' : ''").catch(()=>null);if(ready==='true')return;if(ready==='error')throw Error('Game reported load error: '+await evaluate("document.getElementById('message')?.textContent"));await sleep(100)}throw Error('Game did not load')}
  const releaseResponse=await fetch(base+'/AULA-EI/version.json',{cache:'no-store'})
  assert(releaseResponse.ok,'release manifest available')
  const release=await releaseResponse.json()
  assert.equal(release.paco_release,String(release.release).replace(/[^a-zA-Z0-9_-]/g,'_'),'PACO release matches Aula EI build')
  const url=base+'/AULA-EI/events/paco/releases/'+release.paco_release+'/index.html'
  const profile='#profile=11111111-1111-4111-8111-111111111111'
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]})
  // Keep pagehide autosave separate from the legacy fixture seeded before QA navigation.
  await load(url+'#profile=44444444-4444-4444-8444-444444444444')
  assert.equal(await evaluate("document.getElementById('debug').hidden && document.getElementById('practiceTools').hidden"),true)
  assert.equal(await evaluate("typeof window.pacoTest === 'undefined'"),true)
  assert.equal(await evaluate("document.getElementById('pacoSaveStatus').textContent.includes('Práctica local') && !officialPaco && pacoProfileScope===null"),true,'standalone game remains local practice, not an official ranked session')
  assert.equal(await evaluate("document.getElementById('zoom').value"),'1.65')
  const desktop=await evaluate(`(()=>{const world=document.getElementById('stage').getBoundingClientRect(),panel=document.getElementById('pauseDialog');return {w:world.width,h:world.height,viewportW:innerWidth,viewportH:innerHeight,closed:!panel.open,controls:document.querySelectorAll('.world-menu button').length,hud:getComputedStyle(document.getElementById('globalHud')).display}})()`)
  assert(desktop.w>=desktop.viewportW*.99 && desktop.h>=desktop.viewportH*.99,'desktop world must fill the viewport')
  assert(desktop.closed && desktop.controls===2 && desktop.hud==='none','unnecessary interface remains visible')
  assert.equal(await evaluate("document.getElementById('pacoLaunch').open"),true,'creator/title appears before the game');
  await evaluate("document.getElementById('pacoSkipCreator').click()");
  assert.equal(await evaluate("document.getElementById('pacoContinue').disabled"),true,'new browser has no saved game');
  await evaluate("document.getElementById('pacoNew').click();document.getElementById('pacoNewName').value='PACO CI';document.getElementById('pacoNewForm').requestSubmit()");
  assert.equal(await evaluate("Boolean(document.querySelector('.story-film'))"),true,'opening cinematic only after starting a named game');
  const movieMaster=await evaluate(`(async()=>{const v=document.querySelector('video.paco-cinematic-video');if(!v)return null;
    const supports=v.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"');
    if(!supports)return {unsupported:true};
    for(let i=0;i<100&&v.readyState<1&&!v.error;i++)await new Promise(r=>setTimeout(r,100));
    return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,paused:v.paused,error:v.error?.code||null};
  })()`);
  assert(movieMaster,'V80 opening uses a native video master');
  if(!movieMaster.unsupported)assert(movieMaster.width>=1920&&movieMaster.height>=1080&&Math.abs(movieMaster.width/movieMaster.height-16/9)<.01&&Math.abs(movieMaster.duration-15)<.5&&movieMaster.paused&&!movieMaster.error,'V80 decoded opening with reduced-motion pause');
  assert(await evaluate("document.querySelector('.paco-film-frame .story-film')!==null&&document.querySelectorAll('.paco-film-progress span').length===1&&document.querySelector('.paco-feature-mode')!==null"),'V80 single opening feature');

  await evaluate("[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Omitir cinemática').click()")
  await sleep(100)
  await evaluate("document.getElementById('pauseButton').click()")
  assert.equal(await evaluate("document.getElementById('pauseDialog').open && !document.getElementById('missionPanel').hidden"),true)
  assert((await evaluate("document.getElementById('journalClue').textContent")).includes('Biblioteca'))
  await evaluate("document.getElementById('settingsTab').click()")
  assert.equal(await evaluate("!document.getElementById('settingsPanel').hidden && document.getElementById('missionPanel').hidden"),true)
  await evaluate("document.getElementById('resumeButton').click()")
  assert.equal(await evaluate("document.getElementById('pauseDialog').open"),false)
  // Exercise the real render loop with reduced camera motion, not a supplied animation time.
  const pondMotion=await evaluate(`(async()=>{
    const atlas=CampusNature.sprites(),draw=ctx.drawImage,positions=new Set();
    ctx.drawImage=function(image,...args){
      if(image===atlas&&args[1]===0){
        const m=this.getTransform();
        positions.add([m.a,m.b,args[0]].join());
      }
      return draw.call(this,image,...args);
    };
    try{
      campusSky.value='night';
      const wait=()=>new Promise(resolve=>setTimeout(resolve,900));
      await wait();
      const moving=positions.size;
      campusMotion.value='off';positions.clear();await wait();
      return [reducedMotion,moving>1,positions.size===1];
    }finally{ctx.drawImage=draw;campusMotion.value='on';campusSky.value='auto'}
  })()`)
  assert.deepEqual(pondMotion,[true,true,true],'fish move with reduced camera motion and stop on explicit pause')
  await cdp('Emulation.setEmulatedMedia',{features:[]})
  console.log('PACO OK: borderless viewport, two controls, journal, settings and resume')
  await evaluate("localStorage.setItem('aula-ei:event:paco:v9:11111111-1111-4111-8111-111111111111:save','legacy-snapshot');localStorage.setItem('aula-ei:event:paco:v9:11111111-1111-4111-8111-111111111111:ranking','legacy-ranking')")
  await load(url+'?qa=1'+profile)

  // V79.6: a new player has guidance before accepting a mission. Clock uses actual mission timestamps.
  const companion=await evaluate(`(()=>{
    const t=pacoTest,r=t.progress,initial=currentObjective();
    updateWorkshopGuide(true);updateGuideClock(true);
    const visible=!document.getElementById('workshopGuide').hidden;
    const before=r.missions.library.start,totalBefore=r.started;
    try{
      r.missions.library.start=Date.now()-65000;r.started=Date.now()-95000;updateGuideClock(true);
      const clock=document.getElementById('pacoClockMission').textContent;
      const total=document.getElementById('pacoClockTotal').textContent;
      document.getElementById('wsGuideHint').click();const hint=document.getElementById('wsGuideCoachBox').dataset.tone;
      document.getElementById('wsGuideCollapse').click();const collapsed=document.getElementById('wsGuideCollapse').getAttribute('aria-expanded');
      document.getElementById('wsGuideCollapse').click();
      return {visible,initial:initial?.music===true,clock,total,hint,collapsed};
    }finally{r.missions.library.start=before;r.started=totalBefore;updateGuideClock(true)}
  })()`);
  assert(companion.visible&&companion.initial,'mission companion visible before acceptance');
  assert(companion.clock.startsWith('00:01:05')&&companion.total.startsWith('00:01:35'),'game clock reflects stored timestamps');
  assert(companion.hint==='hint'&&companion.collapsed==='false','contextual hint and collapsible guide');
  console.log('PACO OK: campaign companion and read-only mission clock');
  // Reproducible visual evidence from the actual versioned build, no real LMS session.
  const visualDir=join(process.cwd(),'paco-qa');
  await mkdir(visualDir,{recursive:true});
  const screenshot=async name=>{
    const shot=await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(visualDir,name+'.png'),Buffer.from(shot.data,'base64'));
  };
  // V74: exercise the real canvas pointer events and the live tactical view.
  const clickProbe=await evaluate(`(()=>{
    const t=pacoTest; if(dlg.open)dlg.close(); if(pauseDialog.open)pauseDialog.close();
    t.changeScene('campus');t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);
    PacoClick.setMode('click');t.render();
    const canvas=document.getElementById('game'),r=canvas.getBoundingClientRect();
    const origin=PacoClick.world(0,0),edge=PacoClick.world(canvas.width,canvas.height);
    const start={x:t.player.x,y:t.player.y};
    for(const radius of [72,56,40])for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,p={x:start.x+Math.cos(angle)*radius,y:start.y+Math.sin(angle)*radius};
      if(PacoClick.targetAt(p)||t.isBlocked(p.x,p.y)||!portalClearPath(start.x,start.y,p.x,p.y))continue;
      const x=r.left+(p.x-origin.x)/(edge.x-origin.x)*r.width,y=r.top+(p.y-origin.y)/(edge.y-origin.y)*r.height;
      if(document.elementFromPoint(x,y)===canvas)return {start,p,x,y};
    }
    return null;
  })()`);
  assert(clickProbe,'click-only mode has a reachable canvas destination');
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x:clickProbe.x,y:clickProbe.y,button:'right',buttons:2,clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:clickProbe.x,y:clickProbe.y,button:'right',buttons:0,clickCount:1});
  await screenshot('visual-v74-click-navigation');
  for(let i=0;i<80;i++){if(!await evaluate('PacoClick.active'))break;await sleep(60)}
  const reached=await evaluate('({x:pacoTest.player.x,y:pacoTest.player.y,active:PacoClick.active,blocked:pacoTest.isBlocked(pacoTest.player.x,pacoTest.player.y)})');
  assert(!reached.active&&!reached.blocked&&Math.hypot(reached.x-clickProbe.p.x,reached.y-clickProbe.p.y)<3,'real right-click reaches destination without teleporting or clipping');
  assert(await evaluate(`(()=>{
    const t=pacoTest,start={x:t.player.x,y:t.player.y};
    return !PacoClick.request({x:1080,y:830},false)&&!PacoClick.active&&t.player.x===start.x&&t.player.y===start.y;
  })()`),'blocked pond click is rejected');
  assert(await evaluate(`(()=>{
    const map=document.getElementById('clickMapPanel'),mini=document.getElementById('clickMinimap');
    const c=mini.getContext('2d'),data=c.getImageData(0,0,mini.width,mini.height).data;
    const hasArt=data.some((v,i)=>i%4!==3&&v>100);
    document.getElementById('clickMapZoom').click();pacoTest.render();
    return !map.hidden&&hasArt&&[1,1.65].includes(zoom);
  })()`),'minimap uses rendered scene art and tactical camera');
  await screenshot('visual-v74-click-tactical');
  // V75 checks: real authored interaction anchors, no proximity-only activation,
  // toolbelt ownership, and repeat clicks that replace the previous command.
  const precision=await evaluate(`(()=>{
    const t=pacoTest,assert=(v,m)=>{if(!v)throw Error(m)};
    const originalMode=PacoClick.mode;
    PacoClick.setMode('click');
    t.changeScene('library');t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);t.render();
    const z=t.map.interactions.find(q=>q.id==='libros'),dest={id:z.id,x:z.x+z.w/2,y:z.y+z.h/2,npc:false,kind:'objective',label:z.label};
    const route=PacoClick.preciseRoute(dest);
    assert(route&&route.path.length>=2,'precision route to authored library table');
    assert(route.path.every((p,i)=>i===0||portalClearPath(route.path[i-1].x,route.path[i-1].y,p.x,p.y)),'precision route sweeps collisions');
    assert(!PacoClick.atAnchor(dest,route.anchor),'not at anchor before walking');
    t.setPlayer(route.anchor.x,route.anchor.y,route.anchor.face);assert(PacoClick.atAnchor(dest,route.anchor),'exact authored anchor is valid');
    const state=JSON.stringify(t.progress.library);
    PacoTools.arrive(z);assert(!dlg.open&&JSON.stringify(t.progress.library)===state,'arrival does not open or complete table puzzle');
    PacoTools.update(true);assert(document.querySelectorAll('#pacoToolSlots button').length===6,'six real inventory slots');
    assert(document.querySelector('[data-tool=scanner]').disabled&&!t.log.scanner,'scanner locked before pickup');
    assert(document.querySelector('[data-tool=hammer]').disabled,'hammer locked before pickup');
    assert(document.querySelector('.paco-click-burst-overlay')&&getComputedStyle(document.querySelector('.paco-click-burst-overlay')).pointerEvents==='none','Aula EI burst layer never intercepts input');
    PacoClick.setMode(originalMode);
    return true;
  })()`);
  assert(precision,'V75 precise interaction and inventory checks');
  await screenshot('visual-v75-precision-toolbelt');
  const audioChecks=await evaluate(`(()=>{
    const A=PacoAcoustics,assert=(v,m)=>{if(!v)throw Error(m)};
    const l={x:200,y:200},right=A.source(l,245,200),left=A.source(l,155,200),far=A.source(l,600,200);
    assert(right.pan>0&&left.pan<0&&right.gain===left.gain,'symmetric positional stereo');
    assert(far.gain===0&&right.gain>0,'distance attenuation');
    const pondWest=PacoSound.spatialProbe(925,812),pondEast=PacoSound.spatialProbe(1375,660),distant=PacoSound.spatialProbe(200,200);
    assert(pondWest.gain>.8&&pondWest.pan>0&&pondEast.pan<0&&distant.gain===0,'actual shore spatial geometry');
    assert(A.levels({piano:true}).music===0&&A.levels({piano:true}).ambient===0,'piano priority');
    assert(A.levels({speaking:true}).music<A.levels({dialog:true}).music,'voice ducks score');
    assert(A.profiles.warehouse.wet>A.profiles.office1.wet,'room acoustics distinct');
    const clean=A.settings({music:-1,ambient:3,effects:NaN,voice:.4,spatial:false});
    assert(clean.music===0&&clean.ambient===1&&clean.effects===1&&clean.voice===.4&&clean.spatial===false,'safe mix settings');
    const original=PacoSound.getMix(),input=document.getElementById('pacoAudio-ambient');
    input.value='35';input.dispatchEvent(new Event('input'));
    assert(PacoSound.getMix().ambient===.35&&document.getElementById('pacoAudio-ambientValue').textContent==='35%','live category volume');
    assert(JSON.parse(localStorage.getItem('aula-ei:paco:audio:v1')).ambient===.35,'settings persisted independently');
    PacoSound.setMix(original);
    return {state:PacoSound.diagnostics().state,spatial:PacoSound.getMix().spatial};
  })()`);
  assert(typeof audioChecks.spatial==='boolean','V76 audio controls and attenuation');
  console.log('PACO V76 OK: positional water, room profiles, voice priority and saved mixer preferences');
  const cinemaChecks=await evaluate(`(()=>{
    const t=pacoTest,assert=(v,m)=>{if(!v)throw Error(m)};
    if(dlg.open)dlg.close();PacoCinema.reset();t.changeScene('library');t.render();
    const chapter=document.getElementById('pacoChapter');
    assert(!chapter.hidden&&chapter.textContent.includes('Las notas perdidas'),'chapter uses authored scene identity');
    assert(getComputedStyle(chapter).pointerEvents==='none','chapter cannot block movement');
    const state=JSON.stringify(t.progress);
    let calls=0;film('Revisión de cinemática',[['library','Primera escena'],['campus','Segunda escena']],()=>{calls++;dlg.close()});
    const next=[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Siguiente escena');next.click();
    assert(document.querySelectorAll('.paco-film-frame').length===1&&document.querySelectorAll('.paco-film-progress .seen').length===2,'film does not accumulate frames');
    assert(document.querySelector('.paco-film-screen')?.width===1120&&document.querySelector('.paco-film-frame').dataset.rendered==='true','V79.7 film uses rendered world canvas');
    const back=[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Escena anterior');back.click();
    assert(document.querySelectorAll('.paco-film-progress .seen').length===1,'cinematic rewind');
    const pause=[...document.querySelectorAll('#logOptions button')].find(b=>['Pausar','Reproducir'].includes(b.textContent));const paused=pause.getAttribute('aria-pressed');pause.click();
    assert(pause.getAttribute('aria-pressed')!==paused&&document.querySelector('.paco-film-frame').dataset.paused===pause.getAttribute('aria-pressed'),'cinematic pause state');
    const skip=[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Omitir cinemática');skip.click();skip.click();
    assert(calls===1&&JSON.stringify(t.progress)===state,'skip completion idempotent and no progress mutation');
    PacoCinema.reset();return true;
  })()`);
  assert(cinemaChecks,'V77 narrative UI regressions');
  const kraftCheck=await evaluate(`(()=>{
    const assert=(v,m)=>{if(!v)throw Error(m)};
    const palette=['guide','walk','blocked'],types=['arrow','badge','point','stop'];
    const atlas=document.createElement('canvas');atlas.width=384;atlas.height=288;
    const c=atlas.getContext('2d');c.fillStyle='#263b50';c.fillRect(0,0,384,288);
    for(let i=0;i<palette.length;i++)for(let j=0;j<types.length;j++){
      const spr=PacoKraft.sprite(types[j],palette[i]),d=spr.getContext('2d').getImageData(0,0,32,32).data;
      assert(spr===PacoKraft.sprite(types[j],palette[i]),'sprite cache reuses same atlas tile');
      assert(d.some((v,k)=>k%4===3&&v===255)&&d.some((v,k)=>k%4===3&&v===0),'transparent relief sprite');
      PacoKraft.draw(c,types[j],palette[i],j*96+48,i*96+48,64);
    }
    assert(getComputedStyle(document.getElementById('pacoChapter')).pointerEvents==='none','kraft notice is nonblocking');
    assert(getComputedStyle(document.getElementById('hint')).pointerEvents==='none','kraft interaction hint is nonblocking');
    return atlas.toDataURL('image/png').split(',')[1];
  })()`);
  await writeFile(join(visualDir,'visual-v77-kraft-guide-sprites.png'),Buffer.from(kraftCheck,'base64'));
  console.log('PACO V77.1 OK: twelve cached paper-cut guide sprites, transparency and nonblocking notices');
  const explorationChecks=await evaluate(`(()=>{
    const t=pacoTest,check=(v,m)=>{if(!v)throw Error(m)};
    PacoClick.setMode('hybrid');
    const previous=JSON.stringify(t.progress.missions),ranking=JSON.stringify(t.rank);
    const discoveries=[];
    for(const sc of ['campus','library2','workshop','office3']){
      if(dlg.open)dlg.close();t.changeScene(sc);t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);
      const entries=PacoExplore.objects();
      check(entries.length===(sc==='workshop'?0:1),'only genuine discovery stations available '+sc);
      for(const o of entries){
        check(!t.isBlocked(o.x,o.y)&&!t.isBlocked(o.anchor.x,o.anchor.y),'walkable discovery '+o.id);
        check(!!PacoClick.groundPath(o.anchor,{x:t.map.spawn.x,y:t.map.spawn.y}),'reachable discovery '+o.id);
        t.setPlayer(o.anchor.x,o.anchor.y,'up');check(PacoExplore.at(o),'physical interaction anchor '+o.id);
        const dest=PacoExplore.targetAt({x:o.x,y:o.y-12});
        check(dest?.id===o.id&&dest.explore,'click selects actual sprite '+o.id);
        discoveries.push(o.id);
      }
    }
    check(new Set(discoveries).size===3,'only three discovery stations; rewards are taught');
    t.changeScene('campus');
    check(!PacoExplore.canRun()&&PacoExplore.speed(true,false)===1&&!PacoExplore.get('workshop-token')&&!PacoExplore.get('campus-seal'),'run and boots not available as ground loot');
    check(!PacoExplore.obtain('campus-seal')&&!PacoExplore.obtain('workshop-token'),'no ground collection bypass');
    const approach=id=>{
      if(dlg.open)dlg.close();const n=t.sceneNPCs().find(n=>n.id===id);check(!!n,id+' exists');
      if(n.shoreAnchor){const a=n.shoreAnchor;check(!t.isBlocked(a.x,a.y)&&t.actorApproach(n,a.x,a.y)&&!!PacoClick.groundPath(a,t.map.spawn),'shore approach reachable');t.setPlayer(a.x,a.y,a.face);return n}
      for(let r=30;r<=64;r+=4)for(let i=0;i<24;i++){const x=Math.round(n.x+r*Math.cos(i*Math.PI/12)),y=Math.round(n.y+r*Math.sin(i*Math.PI/12));
       if(!t.isBlocked(x,y)&&t.actorApproach(n,x,y)&&PacoClick.groundPath({x,y},t.map.spawn)){t.setPlayer(x,y,'up');return n}}
      throw Error('unreachable resident '+id);
    };
    const choose=label=>{if(!document.getElementById('npcSkip').hidden)document.getElementById('npcSkip').click();const b=[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent===label);check(!!b,'visible action '+label);b.click()};
    let coach=approach('resident-coach');t.interact();check(dlg.open,'coach opens conversation');choose('Aprender a correr');
    check(PacoExplore.canRun()&&PacoExplore.speed(true,false)===1.42&&!PacoExplore.has('workshop-token'),'coach unlocks base sprint, not mastery');
    check(PacoExplore.clean(t.progress.exploration).runLearned,'learning is persistent');
    t.interact();if(!document.getElementById('npcSkip').hidden)document.getElementById('npcSkip').click();check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Perfeccionar técnica'),'practice required');dlg.close();
    t.setPlayer(704,827,'up');pose('run');for(let i=0;i<22;i++)t.move(0,-1,.05);releaseMovement();
    check(t.progress.exploration.runDistance>=180,'actual swept running distance recorded');
    coach=approach('resident-coach');t.interact();choose('Perfeccionar técnica');
    check(PacoExplore.has('workshop-token')&&Math.abs(PacoExplore.speed(true,false)-1.62)<.0001,'training reward');
    const elder=approach('resident-pond');t.interact();choose('Aceptar reto');
    check(t.progress.exploration.pondTask&&!PacoExplore.has('campus-seal'),'pond challenge accepted, boots locked');
    t.interact();if(!document.getElementById('npcSkip').hidden)document.getElementById('npcSkip').click();check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Recibir botas'),'must catch and release first');
    check(JSON.stringify(t.progress.missions)===previous&&JSON.stringify(t.rank)===ranking,'training leaves principal mission and ranking intact');
    check(PacoExplore.clean({found:['campus-seal','campus-seal','unknown']}).found.join()==='campus-seal','validated backward-compatible collection save');
    dlg.close();const fish=PacoExplore.get('pond-fish');check(fish&&CampusWeather.clearWater(fish.water.x,fish.water.y,18)&&!t.isBlocked(fish.anchor.x,fish.anchor.y),'central clear water and dry shore');const central=CampusWeather.centralFishingPoint();check(central&&fish.water.x===central.x&&fish.water.y===central.y,'one fixed central landing point');const castDistance=Math.hypot(fish.anchor.x-central.x,fish.anchor.y-central.y);check(!CampusWeather.waterAt(fish.anchor.x,fish.anchor.y)&&castDistance<=310&&!!PacoClick.groundPath(fish.anchor,t.map.spawn),'dry reachable bank and supported cast distance '+JSON.stringify({anchor:fish.anchor,central,castDistance}));const lily=CampusWeather.nativeToWorld(1066,826),pad=CampusWeather.nativeToWorld(1155,867),cascade=CampusWeather.nativeToWorld(1290,739);check(!CampusWeather.waterAt(lily.x,lily.y)&&!CampusWeather.waterAt(pad.x,pad.y),'lily exclusion in scaled coordinates');check(Math.hypot(cascade.x-central.x,cascade.y-central.y)>100,'no waterfall casting');
    t.setPlayer(fish.anchor.x,fish.anchor.y,'up');PacoExplore.inspect(fish.id);
    check(PacoExplore.fishingActive&&!dlg.open&&!document.getElementById('pacoFishing').hidden,'in-world fishing without replacement modal');
    const focus=PacoExplore.cameraFocus();check(focus.width>=Math.abs(fish.anchor.x-central.x)+90&&focus.height>=Math.abs(fish.anchor.y-central.y)+90,'camera fits player and central water');
    check(!PacoClick.request({x:fish.anchor.x+4,y:fish.anchor.y},false),'navigation locked while fishing');
    const waitForBite=()=>{for(let i=0;i<140&&PacoExplore.fishingState!=='bite';i++)PacoExplore.tick(.05);check(PacoExplore.fishingState==='bite','timed bite');};
    check(PacoExplore.fishingAction(),'cast');waitForBite();for(let i=0;i<70;i++)PacoExplore.tick(.05);check(PacoExplore.fishingState==='miss'&&PacoExplore.points()===80,'missed catch gives no points');
    check(PacoExplore.fishingAction(),'retry cast');waitForBite();const landing=PacoExplore.fishingDiagnostics();check(landing.rig.grounded&&CampusWeather.clearWater(landing.rig.end.x,landing.rig.end.y,12),'bobber and line endpoint fully inside safe water');check(PacoExplore.fishingAction()&&PacoExplore.fishingState==='reel','hook fish');
    for(let i=0;i<3;i++){for(let n=0;n<70&&!PacoExplore.fishingDiagnostics().good;n++)PacoExplore.tick(.05);check(PacoExplore.fishingDiagnostics().good,'timing band reachable');check(PacoExplore.fishingAction(),'successful reel action');}
    check(PacoExplore.fishingState==='lift','three reel actions trigger animated retrieval');for(let i=0;i<30;i++)PacoExplore.tick(.05);check(PacoExplore.fishingState==='caught','continuous lift ends in caught');
    check(PacoExplore.fishingAction()&&t.progress.exploration.catches===1&&PacoExplore.points()===120,'release awards forty points once');
    check(dlg.classList.contains('score-acquired')&&scoreReveal?.art?.width===48&&!PacoExplore.fishingActive,'original fish sprite acquisition animation');
    check(!PacoExplore.fishingAction()&&PacoExplore.points()===120,'duplicate release impossible');
    dlg.close();approach('resident-pond');t.interact();choose('Recibir botas');
    check(PacoExplore.has('campus-seal')&&PacoExplore.points()===200&&Math.abs(PacoExplore.speed(false,false)-1.12)<.0001,'boots awarded only by caretaker');
    check(dlg.classList.contains('score-acquired')&&scoreReveal?.art===PacoTreasureArt.sprite('boots'),'actual boot reward cinematic');
    check(!PacoExplore.obtain('campus-seal'),'no duplicate ground reward');

    check(PacoExplore.clean({found:['pond-fish']}).catches===1&&PacoExplore.clean({found:['pond-fish'],catches:999}).catches===5,'old save migration and catch cap');
    check(PacoExplore.points({found:['campus-seal','library-page','workshop-token','office-pin','pond-fish'],catches:5})===500,'bounded total points');
    dlg.close();t.progress.exploration=PacoExplore.clean({found:['campus-seal','workshop-token']});check(Math.abs(PacoExplore.speed(true,false)-1.8144)<.0001&&PacoExplore.speed(false,true)===.44,'stacked upgrades and unchanged crouch');
    t.progress.exploration=PacoExplore.clean(null);PacoExplore.reset();PacoExplore.updateJournal();
    return {count:discoveries.length};
  })()`);
  assert(explorationChecks.count===3,'V79.3 mentor skills and exploration');
  const environmentChecks=await evaluate(`(()=>{
    const t=pacoTest,e=PacoEnvironment,check=(v,m)=>{if(!v)throw Error(m)};
    const im=document.createElement('canvas');im.width=im.height=80;const g=im.getContext('2d');
    const color=(hex,winter)=>{const c=im.cloneNode();const a=c.getContext('2d');a.fillStyle=hex;a.fillRect(0,0,80,80);return e.materialAt('campus',40,40,c,80,80,winter)};
    check(color('#79a645',false)==='grass'&&color('#dcecf8',true)==='snow'&&color('#b7a997',false)==='stone','material field differentiates grass, snow, stone');
    check(e.materialAt('library',0,0,null,0,0)==='wood'&&e.materialAt('workshop',0,0,null,0,0)==='concrete'&&e.materialAt('office1',0,0,null,0,0)==='tile','interior material profiles');
    const opts={scene:'test',player:{x:20,y:40,moving:true},running:true,quality:'hd',free:()=>true,material:()=> 'snow'};
    e.reset('test');e.update(.05,opts);for(let i=0;i<28;i++){opts.player.x+=8;e.update(.05,opts)}
    let d=e.diagnostics();check(d.tracks>0&&d.motes>0&&d.lastStep.mat==='snow'&&e.impulse().strength>0,'real-distance footstep and snow particles');
    const c=document.createElement('canvas');c.width=280;c.height=100;const cx=c.getContext('2d');
    e.drawTracks(cx,null,[],()=>({exposure:0}),'hd',false);e.drawMotes(cx,null,[],()=>({exposure:0}),'hd',false);
    check(cx.getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0),'actual alpha-rendered physical effects');
    const count=d.tracks;opts.player.x+=500;e.update(.05,opts);check(e.diagnostics().tracks===count,'no footprints on teleport');
    opts.reduced=true;opts.player.x+=12;e.update(.05,opts);check(e.diagnostics().tracks===count,'reduced motion suppresses new tracks');
    e.reset('test');opts.reduced=false;opts.free=()=>false;opts.player.x=20;e.update(.05,opts);for(let i=0;i<8;i++){opts.player.x+=8;e.update(.05,opts)}check(e.diagnostics().tracks===0,'no effects inside blocked footprints');
    opts.free=()=>true;e.reset('test');opts.player.x=20;e.update(.05,opts);for(let i=0;i<400;i++){opts.player.x+=8;e.update(.05,opts)}d=e.diagnostics();check(d.tracks<=e.limits.tracks&&d.motes<=e.limits.motes,'bounded effect pools');
    opts.player.moving=false;for(let i=0;i<320;i++)e.update(.05,opts);check(e.diagnostics().tracks===0&&e.diagnostics().motes===0,'effects expire');
    e.reset(t.scene);const frame1=CampusWeather.frame(t.scenes.campus,false,0,'day','normal',t.depthRegions,true),a=frame1.art;
    const frame2=CampusWeather.frame(t.scenes.campus,false,.05,'sunset','normal',t.depthRegions,false);check(frame2.previous?.art===a&&frame2.mix>0&&frame2.mix<1,'graded campus crossfade');
    const sample=CampusWeather.lightAt(frame2,704,827);check(Number.isFinite(sample.exposure)&&/^#[0-9a-f]{6}$/i.test(sample.color),'interpolated actor light');
    const base=frame2.art;for(let i=0;i<20;i++)CampusWeather.frame(t.scenes.campus,false,.05,'sunset','normal',t.depthRegions,false);
    check(frame2.mix===1&&!frame2.previous&&frame2.art===base,'transition terminates without replacing detail cache key');
    const again=CampusWeather.frame(t.scenes.campus,false,0,'day','normal',t.depthRegions,true);check(again.art===a,'bounded sky plate cache reuses previous grade');
    for(let i=0;i<220;i++)e.measure(40,21,'auto');check(e.effectQuality('auto')==='eco'&&e.effectQuality('hd')==='hd','adaptive optional effects preserve explicit HD');
    e.measure(16,3,'hd');check(e.effectQuality('auto')==='auto','explicit graphics mode resets adaptive pressure');
    check(PacoLighting.actorVisible(cx,40,40,10)&&!PacoLighting.actorVisible(cx,-1000,-1000,10),'viewport-aware actor culling');
    e.reset(t.scene);return {material:true,tracks:true,lighting:true,adaptive:true};
  })()`);
  assert(environmentChecks.material&&environmentChecks.tracks&&environmentChecks.lighting&&environmentChecks.adaptive,'V79.1 environment and lighting invariants');
  console.log('PACO V79.1 OK: surface material, bounded tracks, collision safety, sky transition, adaptive effects and actor culling');
  const livingChecks=await evaluate(`(()=>{
    const t=pacoTest,l=PacoLiving,check=(v,m)=>{if(!v)throw Error(m)};
    t.changeScene('campus');t.setPlayer(t.map.spawn.x,t.map.spawn.y,'up');
    const story=JSON.stringify(t.progress.missions),npc=t.sceneNPCs().map(n=>[n.id,n.x,n.y]),residents=t.sceneNPCs().filter(n=>n.activity);
    check(residents.length===3&&new Set(residents.map(n=>n.activity)).size===3,'three different residents');
    for(const n of residents){
      check(t.sceneNPCs().every(a=>a===n||a.item||Math.hypot(a.x-n.x,a.y-n.y)>=140),'safe distance from other NPCs '+n.id);
      check(n.shoreAnchor?!t.isBlocked(n.shoreAnchor.x,n.shoreAnchor.y)&&!CampusWeather.waterAt(n.x,n.y):!t.isBlocked(n.x,n.y,n.id),'legal resident stance or accessible shore anchor '+n.id);
      check(!!PacoClick.preciseRoute({id:n.id,npc:true,x:n.x,y:n.y}),'reachable resident '+n.id);
    }
    const free=(x,y)=>!t.isBlocked(x,y)&&!soleContact(Math.round(x),Math.round(y))&&Math.hypot(x-t.map.spawn.x,y-t.map.spawn.y)>36&&!t.map.interactions.some(z=>t.portalDistance(z,x,y)<32);
    const opts={scene:'campus',enabled:true,player:{x:t.player.x,y:t.player.y},sky:'day',free,fishing:false};
    l.reset('campus');l.update(.05,opts);const start=l.diagnostics();
    check(start.activityAtlas&&start.wildlife.length>=12&&start.wildlife.length<=27,'decoded resident atlas and actual-map wildlife');
    for(let i=0;i<100;i++)l.update(.05,opts);
    const end=l.diagnostics();check(JSON.stringify(t.sceneNPCs().map(n=>[n.id,n.x,n.y]))===JSON.stringify(npc)&&JSON.stringify(t.progress.missions)===story,'fixed residents and mission state unchanged');
    const bird=end.wildlife.find(w=>w.type==='bird');check(!!bird,'actual campus bird');
    opts.player={x:bird.x+5,y:bird.y};l.update(.05,opts);check(l.diagnostics().wildlife.some(w=>w.id===bird.id&&w.mode==='takeoff'&&w.z>0),'bird reacts to approach');
    opts.player={x:704,y:827};for(let i=0;i<120;i++)l.update(.05,opts);check(l.diagnostics().wildlife.find(w=>w.id===bird.id).mode==='rest','bird returns to home');
    const types=new Set(start.wildlife.map(w=>w.type));
    check(['bird','butterfly','bee','dragonfly','rabbit','squirrel','firefly'].every(type=>types.has(type)),'seven habitat species placed on the actual campus');
    const routeTargets=new Set();
    for(let i=0;i<680;i++){
      l.update(.05,opts);
      const ws=l.diagnostics().wildlife;
      check(ws.every(w=>Number.isFinite(w.z)&&w.z>=0&&free(w.x,w.y)),'procedural fauna stays on legal terrain');
      for(const w of ws.filter(w=>w.type==='butterfly'&&w.target))routeTargets.add(w.id+':'+Math.round(w.target.x)+':'+Math.round(w.target.y));
    }
    check(routeTargets.size>=6&&l.diagnostics().wildlife.some(w=>w.type==='butterfly'&&w.routeCount>=2&&w.travel>30),'butterflies discover multiple genuine destinations');
    for(const type of ['bee','dragonfly','rabbit','squirrel'])check(l.diagnostics().wildlife.some(w=>w.type===type&&w.travel>10&&w.routeCount>0),'species-specific procedural travel '+type);
    for(let k=0;k<4;k++){const a=CampusNature.swimmer(k,0),b=CampusNature.swimmer(k,2*Math.PI/(k<2?.65:.59));
      check(Math.hypot(a.x-b.x,a.y-b.y)>1,'koi no longer repeats its old fixed lap');
      for(let j=1;j<240;j++){const p=CampusNature.swimmer(k,j*.1),prev=CampusNature.swimmer(k,(j-1)*.1);
        check(Number.isFinite(p.angle)&&Math.hypot(p.x-prev.x,p.y-prev.y)<6&&Math.hypot(p.x-a.x,p.y-a.y)<82,'continuous bounded koi current')}
    }
    check(l.visibleWildlife(true,false).some(w=>w.type==='firefly')&&!l.visibleWildlife(false,true).some(w=>['bee','butterfly','dragonfly','firefly'].includes(w.type)),'season and nocturnal habitat visibility');
    const nocturnal=l.diagnostics().wildlife.filter(w=>w.type==='firefly').reduce((n,w)=>n+w.travel,0);
    for(let i=0;i<160;i++)l.update(.05,{...opts,sky:'night'});
    check(l.diagnostics().wildlife.filter(w=>w.type==='firefly').reduce((n,w)=>n+w.travel,0)>nocturnal,'fireflies roam on their own at night');
    check(JSON.stringify(t.progress.missions)===story,'fauna never mutates mission progression');
    const before=l.diagnostics().clock;l.update(.05,{...opts,enabled:false});check(l.diagnostics().clock===before,'pause and reduced-motion gate');
    const base={frame:0,breath:0,lean:0,state:'idle'},tiles=new Set(),canvas=document.createElement('canvas');canvas.width=640;canvas.height=240;const c=canvas.getContext('2d');c.fillStyle='#203345';c.fillRect(0,0,640,240);
    for(let i=0;i<400;i++){l.update(.05,opts);for(const n of residents){
      const v=l.roleVisual(n,base,{enabled:true,distance:250,player:opts.player,sky:'day'});
      check(!v.prop,'no floating props');
      if(Number.isInteger(v.activityTile)&&!tiles.has(v.activityTile)){tiles.add(v.activityTile);check(l.drawActivity(c,{...n,x:80+v.activityTile*160,y:205},168,v),'directional sprite drawn')}
    }}
    check(tiles.size===4,'four contextual activity sprites');
    const n=residents.find(n=>n.activity==='trees');check(l.roleVisual(n,{...base,state:'greeting',frame:2},{enabled:true,distance:45}).frame===2,'greeting priority');
    check(!l.roleVisual(n,base,{enabled:true,distance:30,speaking:true}).activityTile,'conversation overrides idle');
    check(l.roleVisual(n,base,{enabled:false,distance:250}).activityTile===0,'reduced motion static tree pose');
    for(const id of ['guide','librarian','supervisor','warehouse','analyst','olga'])check(!l.roleVisual({id},base,{enabled:true,distance:250}).prop,'no obsolete occupational prop '+id);
    for(const type of types){const art=l.wildlifeSprite(type,1,false,1),pixels=art.getContext('2d').getImageData(0,0,art.width,art.height).data;
      check(art.width===40&&art.height===36&&pixels.some((v,i)=>i%4===3&&v===255)&&pixels.some((v,i)=>i%4===3&&v===0)&&art===l.wildlifeSprite(type,1,false,1),'individual cached alpha sprite '+type)};
    const sheet=canvas.toDataURL('image/png').split(',')[1];l.reset('campus');return {residents:residents.length,wildlife:start.wildlife.length,tiles:tiles.size,sheet};
  })()`);
  assert(livingChecks.tiles===4&&livingChecks.residents===3&&livingChecks.wildlife>=3,'V79.3 contextual residents');
  await writeFile(join(visualDir,'visual-v79-3-resident-activities.png'),Buffer.from(livingChecks.sheet,'base64'));
  console.log('PACO V79.4 OK: seven species, procedural routes, legal terrain, night/winter behavior, cached sprite art, pause and mission isolation');

  // Capture the actual game at its fixed fishing station, not a mockup.
  const fishingPreview=await evaluate(`(()=>{
    const t=pacoTest;if(dlg.open)dlg.close();t.changeScene('campus');t.setPlayer(t.map.spawn.x,t.map.spawn.y,'up');
    const f=PacoExplore.get('pond-fish');t.setPlayer(f.anchor.x,f.anchor.y,'up');PacoExplore.inspect(f.id);PacoExplore.fishingAction();
    for(let i=0;i<30;i++)PacoExplore.tick(.05);
    for(let i=0;i<65;i++)t.render();
    const snapshot=canvas.toDataURL('image/png').split(',')[1];
    PacoExplore.cancelFishing();return snapshot;
  })()`);
  await writeFile(join(visualDir,'visual-v78-3-actual-pond-cast.png'),Buffer.from(fishingPreview,'base64'));

  const treasureAtlas=await evaluate(`(()=>{
    const c=document.createElement('canvas');c.width=1024;c.height=160;const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.fillStyle='#1f2f3a';g.fillRect(0,0,1024,160);
    const signatures=[];
    for(const [i,k] of ['chest','token','page','pin','fish','boots','boost','compass'].entries()){
      const tile=PacoTreasureArt.sprite(k),p=tile.getContext('2d').getImageData(0,0,64,64).data;
      if(tile.width!==64||tile.height!==64||tile!==PacoTreasureArt.sprite(k)||!p.some((v,i)=>i%4===3&&v===0)||!p.some((v,i)=>i%4===3&&v===255))throw Error('V78.1 raster '+k);
      const colors=new Set();for(let j=0;j<p.length;j+=4)if(p[j+3])colors.add(p[j]+':'+p[j+1]+':'+p[j+2]);
      if(colors.size<8)throw Error('V78.1 material palette '+k);
      signatures.push([...colors].join('|'));g.drawImage(tile,i*128,16,128,128);
    }
    if(new Set(signatures).size!==8)throw Error('distinct material palettes');
    return c.toDataURL('image/png').split(',')[1];
  })()`);
  await writeFile(join(visualDir,'visual-v78-2-collectible-atlas.png'),Buffer.from(treasureAtlas,'base64'));

  console.log('PACO V78 OK: 5 reachable discoveries, physical interaction, duplicate prevention and isolated ranking');




  await evaluate(`(()=>{PacoClick.setMode('classic');pacoTest.render();if(!document.getElementById('clickMapPanel').hidden)throw Error('classic controls must hide minimap');PacoClick.setMode('hybrid');document.getElementById('zoom').value='1.65';document.getElementById('zoom').dispatchEvent(new Event('change'));pacoTest.changeScene('campus');pacoTest.setPlayer(pacoTest.map.spawn.x,pacoTest.map.spawn.y,pacoTest.map.spawn.direction);pacoTest.render()})()`);
  console.log('PACO V74 OK: real right-click navigation, collision rejection, tactical minimap and classic controls');
  // Export the actual runtime gait frames, not an illustrative mockup.
  const gaitSheet=await evaluate(`(()=>{
    const c=document.createElement('canvas');c.width=1120;c.height=864;
    const g=c.getContext('2d');g.fillStyle='#172838';g.fillRect(0,0,c.width,c.height);
    g.font='bold 18px sans-serif';g.fillStyle='#f2dfb3';g.fillText('PACO V73 · Pasos laterales desde los sprites aprobados',24,30);
    g.font='13px sans-serif';g.fillStyle='#bed2df';g.fillText('12 fotogramas por dirección · 4 personajes · parte superior original',24,52);
    for(const [i,id] of ['team1','team2','team3','team4'].entries()){
      const sheet=CampusPeople.stepSheet(id),y=80+i*192;
      g.fillStyle='#223647';g.fillRect(16,y,1088,180);g.fillStyle='#f1deb1';g.fillText(id,26,y+25);
      g.imageSmoothingEnabled=true;
      for(let row=0;row<2;row++)for(let f=0;f<12;f++){
        g.drawImage(sheet,f*192,row*256,192,256,96+f*83,y+row*88,64,85);
      }
    }
    return c.toDataURL('image/png').split(',')[1];
  })()`);
  await writeFile(join(visualDir,'visual-npc-v73-steps.png'),Buffer.from(gaitSheet,'base64'));
  const libraryArt=await evaluate(`(()=>{
    const t=pacoTest;t.changeScene('library');t.setPlayer(704,784,'up');zoom=1;graphicsQuality='hd';resizeWorld();t.render();
    return {size:[t.scenes.library.art.naturalWidth,t.scenes.library.art.naturalHeight],
      plate:[worldLighting.plate('hd').width,worldLighting.plate('hd').height],
      shelfCount:t.map.collisions.filter(o=>/^estante_[1-6]$/.test(o.id)).length,
      loungeCount:t.map.collisions.filter(o=>/^lectura_/.test(o.id)).length,
      originalStations:['piano','libros','recepcion','salida','library_up'].every(id=>t.map.interactions.some(z=>z.id===id)),
      rails:libraryGroundStair.rails.every(o=>t.depthRegions.some(r=>r.id===o.id)),
      feetFree:[libraryGroundStair.approach,libraryGroundStair.outside,libraryGroundStair.base].every(p=>!t.isBlocked(...p)),
      stepsSolid:libraryGroundStair.steps.every(p=>t.isBlocked(...p)),
      clearRoute:portalClearPath(...libraryGroundStair.approach,...libraryGroundStair.outside)&&portalClearPath(...libraryGroundStair.outside,...libraryGroundStair.base)}
  })()`);
  assert.deepEqual(libraryArt.size,[2896,2172],'new ground floor HD artwork decoded');
  assert.deepEqual(libraryArt.plate,[4224,3168],'library high-quality composition preserves 3x world density');
   const motionAtlas=await evaluate("[libraryPropAtlas.naturalWidth,libraryPropAtlas.naturalHeight,libraryMotionFrames,libraryMotionCell,Object.keys(libraryMotionRows).length]");
   assert.deepEqual(motionAtlas,[3072,1280,12,256,5],'five library prop animations with twelve HD frames each');
   assert.deepEqual(await evaluate("[miloAtlas.naturalWidth,miloAtlas.naturalHeight]"),[3840,768],'Milo expanded walk and idle atlas');
   const motionChecks=await evaluate(`(()=>{const p=libraryProps[1],before=propState(p),key=run.id+p.id;run.library.search[p.id]=1;propMotion.set(key,performance.now());const start=propPosition(p).x;const mid=propFrame(p,performance.now()+360);propMotion.set(key,performance.now()-1000);const end=propPosition(p).x;run.library.search[p.id]=before;propMotion.delete(key);return [Math.abs(start-p.x)<2,mid>0&&mid<11,end===p.x+p.dx]})()`);
   assert.deepEqual(motionChecks,[true,true,true],'prop animation retains authored collision anchors');
  assert.equal(libraryArt.shelfCount,6,'six original library shelves retained');
  assert.equal(libraryArt.loungeCount,4,'four reading lounges retained');
  assert(libraryArt.originalStations&&libraryArt.rails&&libraryArt.feetFree&&libraryArt.stepsSolid&&libraryArt.clearRoute,'original stations, independent railing depth and controlled stair collision');
  await screenshot('01-biblioteca-plano-completo');
  await evaluate("zoom=1.65;pacoTest.setPlayer(...libraryGroundStair.approach,'right');pacoTest.render()");
  await screenshot('02-biblioteca-escalera-HD');
   await evaluate("zoom=2.2;pacoTest.render()");await screenshot('02b-biblioteca-inferior-zoom-maximo');
   await evaluate("zoom=1.65;pacoTest.render()");
  assert.equal(await evaluate("pacoTest.zone()?.id"),'library_up','new stair entrance reachable');
  await evaluate("pacoTest.interact()");
  assert(await evaluate("reducedMotion||transition.climbTime>=3"),'stair climb follows the treads');
  await sleep(2100);await screenshot('03-biblioteca-subiendo');
  for(let i=0;i<80&&await evaluate("Boolean(pacoTest.transition)");i++)await sleep(100);
  assert.equal(await evaluate("pacoTest.scene"),'library2','visible climb arrives on second floor');
  assert.equal(await evaluate("!pacoTest.isBlocked(pacoTest.player.x,pacoTest.player.y)"),true,'upper landing walkable');
  await evaluate("zoom=1;resizeWorld();pacoTest.render()");await screenshot('04-biblioteca-segundo-piso');
   const upperHD=await evaluate("[worldLighting.plate('hd').width,worldLighting.plate('hd').height,worldLighting.p.heritage,worldLighting.dust.length]");
   assert.deepEqual(upperHD,[4224,3168,true,128],'upper library uses matching HD lighting, detail and dust');
   await evaluate("zoom=2.2;pacoTest.setPlayer(704,650,'down');pacoTest.render()");await screenshot('05-biblioteca-segundo-piso-zoom-maximo');
   await evaluate("zoom=1;pacoTest.render()");
  const returnReady=await evaluate(`(()=>{const t=pacoTest,z=t.map.interactions.find(o=>o.id==='library_down');for(let y=z.y-40;y<=z.y+z.h+40;y+=4)for(let x=z.x-40;x<=z.x+z.w+40;x+=4){if(t.isBlocked(x,y))continue;t.setPlayer(x,y,'down');if(t.zone()?.id===z.id){t.interact();return Boolean(t.transition)}}return false})()`);
  assert(returnReady,'upper stair exit reachable');for(let i=0;i<80&&await evaluate("Boolean(pacoTest.transition)");i++)await sleep(100);
  assert.equal(await evaluate("pacoTest.scene==='library'&&!pacoTest.isBlocked(pacoTest.player.x,pacoTest.player.y)"),true,'visible descent returns to free ground-floor landing');
  await evaluate("graphicsQuality='auto';zoom=1.65;pacoTest.changeScene('campus');pacoTest.setPlayer(pacoTest.map.spawn.x,pacoTest.map.spawn.y,pacoTest.map.spawn.direction);resizeWorld();pacoTest.render()");
  console.log('PACO V46 OK: original room layout, new 2x asset, HD light plate, collision geometry and stair travel');

  const checks=await evaluate(`(async()=>{
    const t=window.pacoTest, out=[];
    const check=(condition,label)=>{if(!condition)throw Error(label);out.push(label)};
    const dialog=document.getElementById('missionDialog');
    const close=()=>{if(dialog.open)dialog.close()};
    const choose=(text)=>{const skip=document.getElementById('npcSkip');if(!document.getElementById('npcDialogueNav').hidden&&!skip.hidden)skip.click();const b=[...document.querySelectorAll('#logOptions button')].find(x=>x.textContent.includes(text));if(!b)throw Error('Option unavailable: '+text);b.click()};
    const jump=(scene)=>{close();t.changeScene(scene);t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);t.render()};
    const visit=(id,fn)=>{close();const z=t.map.interactions.find(x=>x.id===id);if(!z)throw Error('Interaction missing: '+id);fn(z)};
    // Synthetic obstacle with a narrow opening: guide must route around it,
    // never through the wall, and an enclosed goal must return null.
    const free=(x,y)=>x>=0&&x<320&&y>=0&&y<240&&!(x>=128&&x<=160&&y<160);
    const clear=(x,y,tx,ty)=>{const n=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/4));for(let i=1;i<=n;i++)if(!free(x+(tx-x)*i/n,y+(ty-y)*i/n))return false;return true};
    const path=PacoMissionRoute.plan({x:32,y:64},{x:272,y:64},free,clear,(x,y)=>Math.hypot(x-272,y-64)<12,{width:320,height:240});
    check(path?.length>=3&&path.some(p=>p.y>=160)&&path.every((p,i)=>i===0||clear(path[i-1].x,path[i-1].y,p.x,p.y)),'V74 route detours around solid wall');
    check(PacoMissionRoute.markers(path).every(m=>free(m.x,m.y)),'V74 ground markers stay on walkable tiles');
    check(PacoMissionRoute.plan({x:32,y:64},{x:272,y:64},free,clear,()=>false,{width:320,height:240})===null,'V74 unreachable objective returns null');
    let actualRoutes=0;
    for(const [sc,id] of [['library','libros'],['workshop','log_tools'],['office1','office_reception']]){
      jump(sc);const z=t.map.interactions.find(q=>q.id===id),pos=[t.player.x,t.player.y];
      const route=planMissionRoute({id,x:z.x+z.w/2,y:z.y+z.h/2,kind:'objective',npc:false});
      if(route){actualRoutes++;const end=route.at(-1);check(!!objectApproach(z,end.x,end.y)&&route.every((p,i)=>i===0||portalClearPath(route[i-1].x,route[i-1].y,p.x,p.y)),'V74 safe interaction route '+sc);}
      check(pos.join()===[t.player.x,t.player.y].join(),'V74 route never moves PACO '+sc);
    }
    check(actualRoutes>=1,'V74 at least one authored mission route from spawn');jump('campus');
    check(Object.keys(t.scenes).length===9,'9 scenes loaded');check(t.testMode&&t.progress.practice&&t.rank.length===0,'test mode starts with no ranking');check(Object.values(t.progress.missions).every(m=>m.start===null),'old progress ignored');check(Object.keys(t.christmasArt).length===7&&Object.values(t.christmasArt).every(a=>a.on.width>0&&a.off.height>0),'seven original Christmas assets decoded');check(!t.christmasLit(),'lights initially off');
    check(t.npcList.length===22,'22 NPC and quest item definitions, including two new mentors');check(t.npcList.every(n=>!n.unplaced),'all story NPCs placed on free map cells');
    jump('campus');
    check(!t.depthRegions.some(o=>o.id==='estanque_y_cascada'),'water cannot hide an actor on the shore');
    check([[1080,830],[1146,882],[1170,733],[1280,703],[1226,804],[1217,850]].every(([x,y])=>t.isBlocked(x,y)),'shore, water, bridge and waterfall are solid');
    check(!t.isBlocked(1290,805),'path east of the pond remains open');
    t.setPlayer(1290,805,'left');
    for(let step=0;step<24;step++)t.move(-1,0,.05);
    check(t.player.x>=1220&&t.player.x<1290&&!t.isBlocked(t.player.x,t.player.y),'cannot walk into the pond');
    const people=t.npcList.filter(n=>!n.item);
    check(people.length===19&&new Set(people.map(n=>npcAssets[n.id])).size===17,'19 people with approved portrait atlas and two mentor aliases');
    for(const n of people){
      const pose=(x,ms)=>CampusPeople.pose(n.id,x,ms,true);
      check(CampusPeople.has(n.id)&&actorHeight(n)===Math.round(.9*PacoApprovedPlayer.height(t.map.player.height)),'height '+n.id);
      pose(180,0);
      check(new Set(Array.from({length:30},(_,i)=>pose(80,50*i))).size===4&&pose(80,3000)===0,'single greeting '+n.id);
      pose(180,3100);pose(80,3200);
      check(pose(80,3500)===2&&CampusPeople.pose(n.id,80,3600,false)===0,'repeat on return and respect reduced motion '+n.id);
      const original=[n.x,n.y,n.radius,n.talkRadius].join();
      const still=CampusPeople.activity(n.id,250,4000,false),idle=CampusPeople.activity(n.id,250,4100,true),idle2=CampusPeople.activity(n.id,250,4600,true);
      check(still.frame===0&&still.breath===0&&still.lean===0&&idle.state==='idle'&&idle.breath!==idle2.breath,'NPC breathing and reduced motion '+n.id);
      check(CampusPeople.activity(n.id,40,5000,true,{active:true,elapsed:500}).state==='speaking'&&new Set(Array.from({length:28},(_,i)=>CampusPeople.speakingFrame(n.id,i*160))).size>=3,'NPC speech gestures '+n.id);
      check(CampusPeople.portrait(n.id,0)!==CampusPeople.portrait(n.id,2)&&CampusPeople.portrait(n.id,2)===CampusPeople.portrait(n.id,2),'animated portrait cache '+n.id);
      check(original===[n.x,n.y,n.radius,n.talkRadius].join(),'NPC interaction footprint preserved '+n.id);
    }
    const reference=new Image();reference.src='./assets/people-v54.webp';await reference.decode();
    const top=document.createElement('canvas');top.width=192;top.height=207;const tc=top.getContext('2d',{willReadFrequently:true});
    for(const [i,id] of [[13,'team1'],[14,'team2'],[15,'team3'],[16,'team4']]){
      const sheet=CampusPeople.stepSheet(id),g=sheet.getContext('2d',{willReadFrequently:true});
      check(sheet.width===2304&&sheet.height===512,'12 dedicated steps in each lateral direction '+id);
      tc.clearRect(0,0,192,207);tc.drawImage(reference,(i%2)*768,Math.floor(i/2)*256,192,207,0,0,192,207);
      const approved=tc.getImageData(0,0,192,207).data;
      for(let row=0;row<2;row++){
        const feet=new Set();
        for(let frame=0;frame<12;frame++){
          const upper=g.getImageData(frame*192,row*256,192,207).data;
          check(upper.every((v,j)=>v===approved[j]),'approved upper silhouette unchanged '+id+'/'+row+'/'+frame);
          const lower=g.getImageData(frame*192,row*256+207,192,49).data;
          let hash=0;for(let j=0;j<lower.length;j++)hash=Math.imul(hash,31)+lower[j]|0;
          feet.add(hash);
        }
        check(feet.size>=6,'alternating boot movement '+id+'/'+row);
      }
    }
    check(CampusPeople.stepSheet('supervisor')===null&&!CampusPeople.canStep('olga'),'mission guides cannot patrol');
    check(chooseNpcRoute(100,100,(x)=>x>=100&&x<=140)===140&&chooseNpcRoute(100,100,(x)=>x>=76&&x<=100)===76&&chooseNpcRoute(100,100,(x)=>x===100)===null,'route sweep rejects obstacles and falls back safely');
    check(PacoLighting.targetSize(1920,1080,1,'ultra').join()==='7680,4320','8K output at 16:9');
    for(const s of Object.keys(t.scenes)){jump(s);check(t.map.interactions.length>0,'scene '+s+' has interaction zones');check(t.scenes[s].mask.length===1408*1056*4,'collision mask '+s)}
    // Pixel-level verification uses the same clipping function as the live renderer.
    const scratch=document.createElement('canvas');scratch.width=1408;scratch.height=1056;
    const dc=scratch.getContext('2d',{willReadFrequently:true});
    const sample=(x,y)=>Array.from(dc.getImageData(x,y,1,1).data).join(',');
    const clipTest=(regions,footY,playerX)=>{dc.fillStyle='#225588';dc.fillRect(0,0,1408,1056);dc.save();pacoClipActor(dc,regions,footY,{left:0,top:0,right:1408,bottom:1056},playerX);dc.fillStyle='#ff0000';dc.fillRect(0,0,1408,1056);dc.restore()};
    const hidden='34,85,136,255',shown='255,0,0,255';
    const cases={campus:'arco_porton',library:'piano',library2:'archivo_1_1',workshop:'montacargas',warehouse:'rack_A01',office1:'recepcion',office2:'centro',office3:'mesa_mejora',hub:'premio_mayor'};
    for(const [scene,id] of Object.entries(cases)){
      jump(scene);const all=t.depthRegions;
      check(all.length>=t.map.occluders.length&&all.every(o=>Number.isFinite(o.depth)&&o.points.length>=3&&o.points.every(p=>p.every(Number.isFinite))),'valid depth geometry '+scene);
      const o=all.find(x=>x.id===id);check(Boolean(o),'foreground silhouette '+scene);
      const p=new Path2D();p.moveTo(...o.points[0]);for(const q of o.points.slice(1))p.lineTo(...q);p.closePath();
      let inside;for(let y=Math.ceil(o.minY+4);y<o.maxY-4&&!inside;y+=3)for(let x=Math.ceil(o.minX+4);x<o.maxX-4&&!inside;x+=3)if(dc.isPointInPath(p,x,y)&&dc.isPointInPath(p,x+2,y+2)&&dc.isPointInPath(p,x-2,y-2))inside=[x,y];
      check(Boolean(inside),'interior pixel '+scene);
      clipTest([o],o.depth-1);check(sample(...inside)===hidden,'actor behind object hidden '+scene);
      clipTest([o],o.depth+1);check(sample(...inside)===shown,'actor in front remains visible '+scene);
    }
    // V14 coverage: sample every on-map silhouette, not just a representative.
    let inspected=0,offscreen=0;
    const interior=(o)=>{
      const p=new Path2D();p.moveTo(...o.points[0]);for(const q of o.points.slice(1))p.lineTo(...q);p.closePath();
      for(let y=Math.max(0,Math.ceil(o.minY));y<Math.min(1056,Math.floor(o.maxY));y++)
        for(let x=Math.max(0,Math.ceil(o.minX));x<Math.min(1408,Math.floor(o.maxX));x++)
          if(dc.isPointInPath(p,x-1,y-1,'evenodd')&&dc.isPointInPath(p,x+2,y-1,'evenodd')&&dc.isPointInPath(p,x-1,y+2,'evenodd')&&dc.isPointInPath(p,x+2,y+2,'evenodd')&&dc.isPointInPath(p,x+.5,y+.5,'evenodd'))return [x,y];
      return null;
    };
    const pixelClip=(o,footY,x,y)=>{
      dc.fillStyle='#225588';dc.fillRect(x,y,1,1);
      dc.save();pacoClipActor(dc,[o],footY,{left:x,top:y,right:x+1,bottom:y+1});
      dc.fillStyle='#ff0000';dc.fillRect(x,y,1,1);dc.restore();
      return sample(x,y);
    };
    const zoomSelect=document.getElementById('zoom');
    const originalZoom=zoomSelect.value;
    for(const scene of Object.keys(t.scenes)){
      jump(scene);
      const masks=t.depthRegions;
      check(masks.every(o=>o.inverse instanceof Path2D),'compiled clipping paths '+scene);
      check(new Set(masks.map(o=>o.id)).size===masks.length,'unique foreground ids '+scene);
      let n=0;
      for(const o of masks){
        const point=interior(o);
        if(!point){offscreen++;continue;}
        const [x,y]=point;
        const behind=pixelClip(o,o.depth-1,x,y);if(behind!==hidden)throw Error('behind silhouette '+scene+'/'+o.id+' at '+x+','+y+' actual '+behind);
        if(pixelClip(o,o.depth,x,y)!==shown)throw Error('depth equality '+scene+'/'+o.id);
        n++;inspected++;
      }
      check(n>0,'all sampleable masks behind/front '+scene+' ('+n+'/'+masks.length+')');
      const spawn=t.map.spawn;
      for(const value of ['1','1.65','2.2']){
        zoomSelect.value=value;zoomSelect.dispatchEvent(new Event('change'));
        for(const [direction,dx,dy] of [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]){
          t.setPlayer(spawn.x,spawn.y,direction);
          t.move(dx,dy,.035);t.render();
          if(!Number.isFinite(t.player.x)||!Number.isFinite(t.player.y))throw Error('invalid movement '+scene+'/'+direction);
        }
      }
      check(true,'renderer: three camera modes, four movement directions '+scene);
    }
    check(inspected>250,'V14 silhouette samples '+inspected+'; no full interior pixel '+offscreen);
    // Exercise walkable positions near actual foreground geometry, not just spawn.
    const blindSpots={campus:[220,441],library:[582,795],library2:[340,387],
      workshop:[238,335],warehouse:[700,529],office1:[380,560],
      office2:[245,800],office3:[1045,843],hub:[590,893]};
    let nearRenderCount=0;
    for(const [scene,id] of Object.entries(cases)){
      jump(scene);const o=t.depthRegions.find(r=>r.id===id);
      check(t.isBlocked(...blindSpots[scene]),'unsafe foreground blocked '+scene);
      check(!t.isBlocked(t.map.spawn.x,t.map.spawn.y),'spawn clear '+scene);
      if(scene==='campus'){
        check(t.isBlocked(704,940),'gate blind spot closed');
        for(const [x,y] of [[375,884],[390,910],[447,831],[614,748],[794,748]])check(t.isBlocked(x,y),'campus planting '+x+','+y);
        check(!t.isBlocked(470,875)&&!t.isBlocked(375,875),'library bend clear');
        clipTest(t.depthRegions,875,470);
        check(sample(470,861)===hidden&&sample(470,801)===shown,'library leaves hide feet but leave cap visible');
        check(t.isBlocked(974,730)&&t.isBlocked(1029,719),'pond edge traps closed');
        check(restoreNearbyPosition({x:974,y:730,dir:'down'})&&player.y<710,'old pond save returns to the open path');
        t.setPlayer(980,689,'down');
        for(let i=0;i<12;i++)t.move(0,1,.05);
        check(player.y>706&&player.y<710,'stop at the wide bank');
        for(let i=0;i<5;i++)t.move(1,0,.05);
        check(player.x>1000&&!t.isBlocked(player.x,player.y),'can turn along the bank');
        for(let i=0;i<10;i++)t.move(0,-1,.05);
        check(player.y<659,'can leave the pond');
        t.setPlayer(220,330,'down');
        for(let i=0;i<32;i++)t.move(0,1,.05);
        check(t.player.y>330&&t.player.y<341,'stop before apple canopy');
      }
      const candidates=[];
      for(const side of [-1,1]){
        let point;
        for(let dy=2;dy<=70&&!point;dy+=4){
          // The player now starts inside the arch. Sample its two inner corners.
          const y=id==='arco_porton'?Math.floor(o.minY)-dy:o.depth+dy*side;
          for(let x=Math.max(10,Math.ceil(o.minX-25));x<Math.min(1398,o.maxX+25);x+=6){
            if(id==='arco_porton'&&side*(x-704)<15)continue;
            if(y>10&&y<1046&&!t.isBlocked(x,y)&&(y>o.minY||id==='arco_porton')&&y-t.map.player.height<o.maxY){point={x,y};break;}
          }
        }
        if(point)candidates.push(point);
      }
      for(const point of candidates){
        for(const value of ['1','1.65','2.2']){
          zoomSelect.value=value;zoomSelect.dispatchEvent(new Event('change'));
          for(const [direction,dx,dy] of [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]]){
            t.setPlayer(point.x,point.y,direction);t.move(dx,dy,.035);t.render();nearRenderCount++;
          }
        }
      }
      check(candidates.length>0,'walkable position near foreground '+scene);
    }
    check(nearRenderCount>=84,'movement near foreground objects: '+nearRenderCount+' rendered combinations');
    zoomSelect.value=originalZoom;zoomSelect.dispatchEvent(new Event('change'));
    // Explicit floor-gap samples against the actual edited furniture groups.
    for(const floor of ['office2','office3']){
      jump(floor);
      const sides=t.depthRegions.filter(o=>o.id.startsWith('mesa_proyectos_silla_lateral_'));
      check(sides.length===2,'independent conference side chairs '+floor);
      clipTest(sides,650);
      check(sample(1065,690)===hidden,'left conference chair masks actor '+floor);
      check(sample(1278,690)===hidden,'right conference chair masks actor '+floor);
      check(sample(1045,690)===shown,'floor beside conference chair stays visible '+floor);
    }
    jump('office1');
    const workstation=t.depthRegions.filter(o=>o.id==='pc1'||o.id.startsWith('pc1_'));
    check(workstation.length===3,'office workstation has separate cabinet and chair');
    clipTest(workstation,300);
    check(sample(960,337)===shown,'office floor beside swivel chair stays visible');
    check(sample(1003,315)===hidden,'office swivel chair occludes actor');
    check(sample(1060,340)===hidden,'office cabinet occludes actor');
    const backChairs=t.depthRegions.filter(o=>o.id.startsWith('mesa_reunion_silla_trasera_'));
    check(backChairs.length===3,'meeting room back chairs have independent masks');
    clipTest(backChairs,700);
    check(sample(1036,744)===hidden,'meeting room rear chair occludes actor');
    check(sample(1073,744)===shown,'meeting room gap between rear chairs stays visible');
    jump('workshop');
    clipTest(t.depthRegions,700);
    check(sample(230,736)===hidden,'forklift cabin masks the actor');
    check(sample(385,746)===shown,'space above forks stays open');
    check(sample(385,822)===hidden,'forks mask the actor at floor level');
    jump('warehouse');
    clipTest(t.depthRegions,290);
    check(sample(330,390)===hidden,'A-01 occludes an actor behind it');
    check(sample(601,410)===shown,'warehouse aisle stays open');
    jump('library');
    const reading=t.depthRegions.filter(o=>o.id.startsWith('lectura_noroeste'));
    clipTest(reading,200);check(sample(240,335)===shown,'library reading rug remains visible');
    const entranceLamps=t.depthRegions.filter(o=>['farol_sur_izq','farol_sur_der'].includes(o.id));
    check(entranceLamps.length===2,'library entrance lamps');
    clipTest(entranceLamps,750);
    check(sample(583,780)===hidden,'library lamp shaft occludes actor');
    check(sample(565,780)===shown,'library floor beside lamp stays visible');
    check(sample(583,840)===hidden,'library lamp pedestal occludes actor');
    jump('hub');
    const lounge=t.depthRegions.filter(o=>o.id.startsWith('sala_izq'));
    clipTest(lounge,710);check(sample(170,820)===shown,'hub lounge floor gap remains visible');
    jump('campus');const arch=t.depthRegions.find(x=>x.id==='arco_porton');
    const lamp=t.depthRegions.find(o=>o.id==='farol_1');
    clipTest([lamp],lamp.depth-1);
    check(sample(601,229)===hidden,'campus lantern occludes behind actor');
    check(sample(601,260)===hidden,'campus lamp shaft occludes behind actor');
    check(sample(610,260)===shown,'campus grass beside lamp remains visible');
    const flags=t.depthRegions.filter(o=>['banderas_oficina','bandera_oficina_der','jardin_banderas_oficina'].includes(o.id));
    check(flags.length===3,'separate office flag and planter silhouettes');
    clipTest(flags,200);
    check(sample(884,185)===hidden,'left flag fabric masks actor');
    check(sample(927,194)===hidden,'right flag fabric masks actor');
    check(sample(890,240)===shown,'air between flagpoles remains visible');
    check(sample(870,240)===hidden,'left flagpole masks actor');
    const tree=t.depthRegions.filter(o=>['arbol_c1','arbol_c1_copa'].includes(o.id));
    clipTest(tree,250);
    check(sample(704,180)===hidden,'central canopy occludes behind actor');
    check(sample(679,258)===shown,'grass beside tree trunk stays visible');
    clipTest([arch],940);
    check(sample(704,920)===hidden,'gate crest lower edge masks actor feet');
    check(sample(704,951)===shown,'gate passage below beam remains open');
    clipTest([arch,arch],940);check(sample(704,920)===hidden,'overlapping silhouettes do not cancel');
    clipTest([arch],1035);check(sample(704,920)===shown,'foreground actor not incorrectly erased');
    jump('campus');
    document.getElementById('pauseButton').click();
    const beforePause={x:t.player.x,y:t.player.y};
    window.dispatchEvent(new KeyboardEvent('keydown',{key:'w',bubbles:true}));
    await new Promise(r=>setTimeout(r,300));
    check(t.player.x===beforePause.x&&t.player.y===beforePause.y,'pause blocks character movement');
    document.getElementById('resumeButton').click();
    await new Promise(r=>setTimeout(r,60));
    const originalX=t.player.x,originalY=t.player.y;t.move(0,-1,.05);check(t.player.y<originalY,'player movement');check(t.isBlocked(0,0),'map boundary collision');t.setPlayer(originalX,originalY,'up');
    jump('hub');visit('hub_grand',t.hubInteract);check(!document.querySelector('#logOptions button'),'grand prize locked initially');close();
    jump('library');visit('piano',t.libraryChallenge);check(document.getElementById('pianoKeys').hidden,'piano locked before mission');choose('Aceptar misión');close();
    const approachActor=(id)=>{close();const n=t.sceneNPCs().find(n=>n.id===id);check(!!n,id+' present');let found=false;for(let r=22;r<=n.talkRadius&&!found;r+=4)for(let k=0;k<24&&!found;k++){const x=Math.round(n.x+r*Math.cos(k*Math.PI/12)),y=Math.round(n.y+r*Math.sin(k*Math.PI/12));if(t.isBlocked(x,y))continue;t.setPlayer(x,y,'up');if(t.zone()?.npc?.id===id)found=true}check(found,id+' reachable');t.render();t.interact()};
    jump('library');check(!t.sceneNPCs().some(n=>n.id==='caroler'),'caroler initially hidden');close();
    const approach=(p)=>{close();const z=t.map.interactions.find(q=>q.id===p.zone);if(!z)throw Error('Missing authored interaction '+p.zone);let found=false;
      for(let y=z.y+3;y<z.y+z.h-2&&!found;y+=4)for(let x=z.x+3;x<z.x+z.w-2&&!found;x+=4){
        if(t.isBlocked(x,y)||p.kind==='bench'&&Math.abs(x-(p.x+p.dx))<28&&Math.abs(y-p.y)<18)continue;
        t.setPlayer(x,y,'up');if(t.zone()?.id===p.zone)found=true;
      }
      check(found,'walkable interaction '+p.id);t.render();t.interact();
    };
    for(const [id,action] of [['books','Desplazar los libros'],['bench','Correr el banquito']]){
      const p=t.libraryProps.find(p=>p.id===id);jump(p.scene);
      check(p.kind!=='books'||t.map.collisions.some(o=>o.id==='mesa_libros'&&p.x>=o.points[0][0]&&p.x+p.dx<=o.points[1][0]&&p.y>o.points[0][1]&&p.y<o.points[2][1]),'books supported by table '+id);
      approach(p);check(!!document.querySelector('.mission-inspection canvas'),'V74 original sprite inspection '+id);choose('Ver pista');check(document.querySelector('.ws-guide-list li.current'),'library hint opens contextual objective list');close();approach(p);choose(action);await new Promise(r=>setTimeout(r,850));check(t.propState(p)===1&&Math.abs(t.propPosition(p).x-(p.x+p.dx))<1,'object examined and score revealed '+id);
      if(p.kind==='bench')check(t.libraryPropBlocked(p.x+p.dx,p.y)&&!t.libraryPropBlocked(p.x,p.y),'stool collision follows motion');
      if(p.kind==='books')check(!t.libraryPropBlocked(p.x,p.y)&&t.isBlocked(p.x,p.y),'table supplies collision without a floor obstacle');
      approach(p);check(document.querySelector('.mission-inspection-caption')?.textContent.includes('HALLAZGO'),'V74 revealed score inspection '+id);choose('Recoger partitura');check(t.propState(p)===2,'score collected '+id);check(dialog.classList.contains('score-acquired'),'score reveal '+id);close();
    }
    jump('library');check(t.pianoAvailable()&&!t.sceneNPCs().some(n=>n.id==='caroler'),'two scores unlock first piano only');visit('piano',t.libraryChallenge);check(t.carols[0].notes.length>=40,'extended first melody');for(const c of t.carols){check(c.notes.length===c.beats.length&&c.notes.length===c.harmony.length&&c.beats.every(b=>b>0)&&new Set(c.beats).size>2,'score rhythm and harmony aligned '+c.name);const tl=t.concertTimeline(c,t.pianoManualCount(c));check(tl.events.length===c.notes.length-t.pianoManualCount(c)&&tl.events.every((e,i)=>i===0||e.offset>tl.events[i-1].offset)&&tl.duration>5,'timed concert '+c.name)}check(!document.getElementById('pianoSheetPanel').hidden&&document.querySelectorAll('.piano-note').length===t.carols[0].notes.length,'full score beside piano');check(!document.getElementById('concertStatus').hidden&&document.querySelectorAll('.piano-note small').length===t.carols[0].notes.length,'concert status and rhythm labels');for(const i of t.carols[0].notes.slice(0,t.pianoManualCount(t.carols[0])))document.getElementById('pianoKeys').children[i].click();check(t.pianoPlaying()&&[...document.getElementById('pianoKeys').children].every(b=>b.disabled),'first half triggers locked automatic performance');for(let wait=0;t.pianoPlaying()&&wait<240;wait++)await new Promise(r=>setTimeout(r,100));check(!t.pianoPlaying()&&document.getElementById('pianoSheetPanel').hidden,'automatic performance completes and hides score');check(t.progress.library.song===1&&t.christmasLit()&&!t.pianoAvailable()&&!t.sceneNPCs().some(n=>n.id==='caroler'),'first carol unlocks errands not singer');check(lastCinematicSeason==='winter'&&document.getElementById('missionTitle').textContent.includes('Noche de paz'),'first carol activates winter immediately in library');close();
    jump('campus');check(!t.sceneNPCs().some(n=>n.item),'items hidden before requests');approachActor('guide');choose('Buscar a Milo');close();check(activeGuideDestination()?.id==='biblioteca','Milo route enters library');jump('library');check(activeGuideDestination()?.id==='library_up','Milo route uses stairs');const up=t.map.interactions.find(z=>z.id==='library_up');const goStair=z=>{for(let y=z.y-40;y<=z.y+z.h+40;y+=4)for(let x=z.x-40;x<=z.x+z.w+40;x+=4){if(t.isBlocked(x,y))continue;t.setPlayer(x,y,'up');if(t.zone()?.id===z.id){t.interact();return true}}return false};check(goStair(up),'library stairs reachable');for(let i=0;i<80&&t.transition;i++)await new Promise(r=>setTimeout(r,100));check(t.scene==='library2'&&!t.isBlocked(t.player.x,t.player.y),'upper library accessible');approachActor('quest_cat');choose('Llamar a Milo');close();check(t.errand('cat')===2&&!t.sceneNPCs().some(n=>n.id==='quest_cat'),'cat follows after pickup');const down=t.map.interactions.find(z=>z.id==='library_down');check(goStair(down),'return stairs reachable');for(let i=0;i<80&&t.transition;i++)await new Promise(r=>setTimeout(r,100));check(t.scene==='library'&&!t.isBlocked(t.player.x,t.player.y),'safe return with Milo');jump('campus');approachActor('guide');choose('Devolver a Milo');close();check(t.errand('cat')===3&&!t.carolerUnlocked(),'one errand insufficient');
    jump('library');approachActor('librarian');choose('Buscar la manzana');close();jump('campus');check(activeGuideDestination()?.id==='taller','apple route includes hammer');check(!t.sceneNPCs().some(n=>n.id==='quest_apple'),'fruit not collectible on tree');approachActor('quest_tree');check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Golpear')),'tree locked without hammer');close();check(!t.sceneNPCs().some(n=>n.id==='quest_hammer'),'no loose hammer on campus');jump('workshop');approachActor('supervisor');choose('Pedir mazo');close();check(t.appleStage()===1,'Camilo hands over hammer');jump('campus');approachActor('quest_tree');check(!t.canStrikeTree()&&![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Golpear')),'cannot strike from wrong position');close();const strike=t.sceneNPCs().find(n=>n.id==='quest_tree');t.setPlayer(strike.x,strike.y,'up');check(t.canStrikeTree()&&strike.y>=486,'reachable lateral position below canopy');t.render();t.interact();choose('Golpear el árbol');check(t.hammerBusy(),'strike animation active');await new Promise(r=>setTimeout(r,1900));check(t.appleStage()===2&&!t.hammerBusy()&&!t.sceneNPCs().some(n=>n.id==='quest_tree'),'strike completes fruit fall');approachActor('quest_apple');choose('Recoger manzana');close();jump('library');approachActor('librarian');choose('Entregar manzana');close();check(t.carolerUnlocked()&&!t.pianoAvailable(),'both errands unlock singer, not final piano');approachActor('caroler');choose('Pedir la partitura');check(t.propState(t.libraryProps[2])===2&&dialog.classList.contains('score-acquired'),'third score handed over by caroler');close();approachActor('caroler');check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent.includes('Pedir la partitura')),'caroler does not duplicate reward');close();
    jump('library');
    check(t.progress.library.reading&&t.pianoAvailable(),'all three scores unlock final piano');visit('piano',t.libraryChallenge);check(t.carols[1].notes.length>=40,'extended second melody');check(document.querySelectorAll('.piano-note').length===t.carols[1].notes.length,'third score visible');for(const i of t.carols[1].notes.slice(0,t.pianoManualCount(t.carols[1])))document.getElementById('pianoKeys').children[i].click();check(t.pianoPlaying(),'final automatic performance');for(let wait=0;t.pianoPlaying()&&wait<240;wait++)await new Promise(r=>setTimeout(r,100));check(!t.pianoPlaying()&&t.progress.missions.library.end!==null,'library mission completed');check(!document.querySelector('video.paco-cinematic-video')&&document.getElementById('missionTitle').textContent.includes('Misión cumplida'),'second carol completes library without replaying the winter film');close();await new Promise(r=>setTimeout(r,250));check(document.getElementById('journalSummary').textContent.includes('1 de 3'),'journal reflects completed library mission');
    jump('office1');t.talkStory(t.npcList.find(n=>n.id==='receptionist'));document.getElementById('npcSkip').click();
    check(document.getElementById('missionBody').tabIndex===0&&document.activeElement===document.getElementById('missionBody'),'full dialogue transcript keyboard-scrollable');
    check(![...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Registrar información de venta'),'Diana cannot register before Camilo and reader');
    check([...document.querySelectorAll('#logOptions button')].some(b=>b.textContent==='Consultar documentación de procesos'),'independent office mission remains available');
    choose('Buscar a Camilo y el lector');close();
    check(!t.log.found.has('diana')&&!t.log.scanner&&t.workshopGuideStep().id==='camilo','early sales visit routes to Camilo without granting progress');
    check(t.workshopGuideDestination().id==='salida','early sales route exits offices toward workshop');
    jump('workshop');visit('log_dispatch',t.workshopInteract);check(!t.log.done,'dispatch initially blocked');close();visit('log_pc',t.workshopInteract);choose('Consultar orden');close();jump('warehouse');visit('log_a01',t.workshopInteract);check(!t.log.found.has('a01'),'scanner required');close();jump('workshop');t.talkStory(t.npcList.find(n=>n.id==='supervisor'));check(dialog.classList.contains('npc-cinematic')&&!document.getElementById('npcDialogueNav').hidden&&document.getElementById('npcSpeaker').textContent==='Camilo','Camilo cinematic dialogue');check(document.getElementById('logOptions').hidden,'choices wait until conversation read');document.getElementById('npcSkip').click();
    const camilo=t.npcList.find(n=>n.id==='supervisor');
    const bodyColor=()=>getComputedStyle(document.getElementById('missionBody')).color;
    check(document.getElementById('missionBody').textContent.includes('Herramientas'),'Camilo explains exact pickup location');
    choose('Registrar novedad logística');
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
    check(t.workshopGuideDestination().id==='salida','guide routes to workshop exit');jump('campus');check(t.workshopGuideDestination().id==='oficinas','guide routes to offices entrance');jump('warehouse');visit('log_b02',t.workshopInteract);check(!t.log.found.has('b02'),'reserve locked before authorization');close();jump('office1');t.talkStory(t.npcList.find(n=>n.id==='receptionist'));check(document.getElementById('npcSpeaker').textContent==='Diana','Diana cinematic speaker');choose('Registrar información de venta');close();check(t.workshopGuideStep().id==='olga'&&t.workshopGuideDestination().id==='office_elevator','guide points to elevator for Olga');jump('office2');check(t.workshopGuideDestination().id==='olga','guide identifies Olga on floor two');t.talkStory(t.npcList.find(n=>n.id==='olga'));check(document.getElementById('npcSpeaker').textContent==='Olga','Olga cinematic speaker');choose('Autorizar búsqueda');close();check(t.workshopGuideDestination().id==='office_elevator','guide routes back to floor one');
    jump('warehouse');visit('log_b02',t.workshopInteract);
    check(!t.log.found.has('b02')&&!document.querySelector('.ws-scan-card'),'B-02 cannot be scanned before reception and previous locations');
    close();visit('log_a02',t.workshopInteract);
    check(!t.log.found.has('a02')&&!document.querySelector('.ws-scan-card'),'A-02 cannot be scanned before reception and A-01');close();
    jump('workshop');check(t.workshopGuideStep().id==='recepcion'&&t.workshopGuideDestination().id==='log_recepcion','single next scan destination');t.render();check(!document.getElementById('workshopGuide').hidden,'objective card visible');document.getElementById('wsGuideHelp').click();check(document.querySelectorAll('.ws-guide-list li').length===17,'full guide including reader pickup');close();
    const settle=async(ms=1100)=>{await new Promise(r=>setTimeout(r,ms))};
    for(const z of ['log_recepcion','log_a01','log_a02','log_b02']){
      if(z==='log_a01'){
        check(t.workshopGuideDestination().id==='enter_stock','guide points to warehouse');
        t.setPlayer(704,286,'up');t.interact();
        for(let i=0;i<50&&t.transition;i++)await settle(80);
        check(!t.transition&&t.player.dir==='up'&&t.player.x===704&&t.player.y===817,'north crossing finishes at warehouse threshold');
        check(t.scene==='warehouse'&&!t.isBlocked(t.player.x,t.player.y),'warehouse door and arrival');
      }
      visit(z,t.workshopInteract);for(const b of [...document.querySelectorAll('.ws-scan-card .ws-button')]){b.click();await settle()}check(t.log.found.has(z.slice(4)),'scan evidence '+z);check(!document.querySelector('.ws-unit'),'cannot pick before reconcile');close()}
    visit('log_plan',t.workshopInteract);document.getElementById('wsValidate').click();check(!t.log.reconciled,'wrong quantities rejected');for(let i=0;i<6;i++)document.querySelector('[data-count="free-plus"]').click();for(let i=0;i<2;i++)document.querySelector('[data-count="hold-plus"]').click();document.getElementById('wsValidate').click();check(t.log.reconciled,'correct stock reconciliation');check(t.workshopGuideStep().id==='pick-a','guide points to collection A-01');close();
    for(const z of ['log_a01','log_b02']){visit(z,t.workshopInteract);while(document.querySelector('.ws-unit:not(:disabled)'))document.querySelector('.ws-unit:not(:disabled)').click();close()}check(t.log.cargo.length===6&&new Set(t.log.cargo).size===6,'six unique released units picked');check(t.workshopGuideStep().id==='pack','guide unlocks packing');check(t.workshopGuideDestination().id==='leave_stock','return route after picking');
    t.setPlayer(704,817,'down');t.interact();
    for(let i=0;i<50&&t.transition;i++)await settle(80);
    check(!t.transition&&t.player.dir==='down'&&t.player.x===704&&t.player.y===311&&!t.isBlocked(t.player.x,t.player.y),'south crossing finishes clear of the shutter');
    check(t.scene==='workshop'&&t.log.cargo.length===6,'cargo returns through warehouse door');
    visit('log_recepcion',t.workshopInteract);check(!document.querySelector('.ws-unit'),'quarantine cannot be picked');close();
    visit('log_pick',t.workshopInteract);check(document.getElementById('wsSeal').disabled,'seal locked until packed');while(document.querySelector('.ws-slot:not(:disabled)'))document.querySelector('.ws-slot:not(:disabled)').click();check(t.log.picked&&t.log.packed.length===6,'six units packed');document.getElementById('wsSeal').click();await settle();check(t.log.sealed,'box sealed');check(t.workshopGuideStep().id==='label','guide points to printing');document.getElementById('wsPrint').click();await settle();check(t.log.label,'label printed');close();visit('log_dispatch',t.workshopInteract);check(document.getElementById('wsDispatch').disabled,'dispatch locked until loading');document.getElementById('wsLoad').click();await settle();check(t.log.loaded,'truck loaded');document.getElementById('wsDispatch').click();await settle(1700);check(t.progress.missions.workshop.end!==null,'logistics mission completed');check(t.workshopGuideStep().id==='reward','guide points to medal');check(t.sceneNPCs().some(n=>n.celebration==='workshop'),'workshop celebration team appears');close();
    // Evaluate real celebration routes in their original maps, away from
    // PACO, without changing mission state or allowing any unsafe placement.
    let routes=0;
    for(const sc of ['workshop','campus']){
      jump(sc);
      const secondary=t.sceneNPCs().filter(n=>CampusPeople.canStep(n.id));
      const fixed=t.sceneNPCs().filter(n=>!CampusPeople.canStep(n.id)).map(n=>[n,n.x,n.y]);
      for(const n of secondary){
        const home=n.x;
        // Position PACO away from the route for the deterministic simulation.
        const far=[t.map.spawn,{x:704,y:728},{x:400,y:850},{x:1000,y:700}].find(p=>!t.isBlocked(p.x,p.y)&&Math.hypot(p.x-n.x,p.y-n.y)>185);
        if(!far)continue;
        t.setPlayer(far.x,far.y,'down');
        for(let i=0;i<140;i++)updateNpcRoutines(.05,true);
        const route=npcRoutines.get(n.id);
        if(!route)continue;
        routes++;
        check(Math.abs(n.x-home)>.05&&Math.abs(n.x-home)<=80&&n.y===route.homeY&&npcRoutinePointFree(n,n.x,n.y),'secondary NPC walks within safe local corridor '+n.id);
        const stopped=n.x;updateNpcRoutines(.05,false);
        check(n.x===stopped&&!route.moving,'reduced motion/pause freezes NPC '+n.id);
        const nearX=n.x+45,nearY=n.y;
        t.setPlayer(nearX,nearY,'left');updateNpcRoutines(.05,true);
        check(n.x===stopped&&!route.moving,'NPC yields to player '+n.id);
      }
      check(fixed.every(([n,x,y])=>n.x===x&&n.y===y),'story NPC positions unchanged '+sc);
    }
    check(routes>0,'at least one authored celebration corridor is valid');
    jump('office1');visit('office_reception',t.officeInteract);check(document.querySelectorAll('[data-process]').length===4&&document.querySelectorAll('.doc-kit .doc-icon').length===4,'four selectable processes and field kit');for(const p of t.processTemplates){const zones=t.scenes['office'+p.floor];check(!!zones&&p.steps.length===5&&new Set([p.station,p.record,p.photo2]).size===3,'distinct procedural stations '+p.id)}document.querySelector('[data-process="service"]').click();close();check(t.office.process==='service'&&t.docStep().id==='interview','selected process and next objective');visit('office_service',t.officeInteract);
    check(document.getElementById('docInterview').disabled,'interview requires questions');
    document.querySelectorAll('.interview-question')[1].click();close();visit('office_service',t.officeInteract);
    check(document.querySelectorAll('.interview-question:disabled').length===1,'interview resumes after closing');
    document.querySelectorAll('.interview-question:not(:disabled)').forEach(b=>b.click());
    document.getElementById('docInterview').click();check(document.querySelector('.mission-evidence-kit progress')?.value===1,'V74 interview updates evidence notebook');check(t.office.interview,'interview recorded');close();visit('office_archive',t.officeInteract);document.getElementById('docRecord').click();close();
    for(const z of ['office_service','office_support']){visit(z,t.officeInteract);document.getElementById('docCapture').click();close();visit(z,t.officeInteract);document.getElementById('docStartTime').click();await settle(1000);check(!document.getElementById('docStop').disabled,'simulated observation finishes');document.getElementById('docStop').click();check(document.querySelector('.mission-evidence-kit progress')?.value===2+t.office.photos.length+t.office.times.length,'V74 evidence notebook reflects captured items');close()}check(t.office.photos.length===2&&t.office.times.length===2,'photo and timing evidence');
    for(const [n,via] of [[3,'office_elevator'],[2,'office_stairs'],[3,'office_stairs'],[2,'office_elevator']]){
      const gate=t.map.interactions.find(z=>z.id===via);
      t.setPlayer(gate.x+gate.w/2,gate.y+gate.h/2,'up');
      t.travelFloor(n,via);
      check(t.transition?.officeRide&&t.transition.lift===(via==='office_elevator'),'office ride starts '+via+' to '+n);
      for(let i=0;i<80&&t.transition;i++)await settle(80);
      check(t.scene==='office'+n&&!t.transition&&t.zone()?.id===via&&!t.isBlocked(t.player.x,t.player.y),'safe office arrival '+via+' to '+n);
    }
    jump('office2');visit('office_improvement',t.officeInteract);check(!document.getElementById('docGenerate'),'design locked before verification');close();visit('office_quality',t.officeInteract);document.querySelector('[data-verify="'+String(!t.docCase().gap)+'"]').click();check(!t.office.verified,'incorrect verification rejected');document.querySelector('[data-verify="'+String(t.docCase().gap)+'"]').click();close();visit('office_improvement',t.officeInteract);document.getElementById('docGenerate').click();check(!t.office.action,'incomplete draft rejected');for(let i=0;i<5;i++)document.querySelector('[data-activity="'+i+'"]').click();const q=t.processTemplates.find(p=>p.id===t.office.process);for(const [key,value] of [['objective',q.objective],['scope',q.scope],['input',q.input],['output',q.output],['control',q.control]]){const sel=document.querySelector('[data-field="'+key+'"]');sel.value=value;sel.dispatchEvent(new Event('change'))}document.getElementById('docGenerate').click();check(t.docReady(),'complete draft generated');const dossier=document.querySelector('.doc-paper .doc-pairs dd');check(dossier&&getComputedStyle(dossier).color==='rgb(57, 42, 27)'&&getComputedStyle(dossier).backgroundColor==='rgb(248, 239, 217)','dossier has dark ink on cream paper');close();jump('office3');visit('office_strategy',t.officeInteract);check(!document.getElementById('docApprove'),'approval locked before review');choose('Ver expediente');check(document.querySelector('.doc-route')?.textContent.includes('Ascensor · piso 2'),'dossier explains route to technical review');document.getElementById('docFollowRoute').click();check(!dialog.open,'route button returns to exploration');jump('office2');visit('office_audit',t.officeInteract);document.getElementById('docReview').click();check(t.office.reviewed,'technical review');close();jump('office3');visit('office_strategy',t.officeInteract);document.getElementById('docApprove').click();check(t.progress.missions.office.end!==null,'office mission completed');check(t.sceneNPCs().some(n=>n.celebration==='office'),'office celebration team appears');close();
    jump('hub');
    check(t.scenes.hub.art.src.endsWith('/mission-hall.webp'),'new mission hall plate loaded');
    for(const [id,art] of Object.entries(rewardImages)){
      check(art.naturalWidth===480&&art.naturalHeight===480&&art.src.endsWith('/award-'+id+'.webp'),'transparent reward sprite '+id);
      dc.clearRect(0,0,480,480);dc.drawImage(art,0,0);
      check(dc.getImageData(0,0,1,1).data[3]===0&&dc.getImageData(240,240,1,1).data[3]>200,'clear edges and opaque center '+id);
    }
    for(const id of ['library','workshop','office']){visit('hub_'+id,t.hubInteract);choose('Reclamar medalla');check(t.progress.missions[id].claimed,'medal '+id);check(document.querySelector('.premium-reward[data-reward="'+id+'"] img')?.src===rewardImages[id].src,'premium medal presentation '+id);close()}visit('hub_grand',t.hubInteract);choose('Reclamar trofeo');check(t.progress.grandClaimed,'grand trophy claimed');check(dialog.classList.contains("paco-feature-mode"),"grand prize uses final feature");check(!!document.querySelector('.story-film'),'final cinematic');close();const actors=sceneRenderables();check(actors.filter(a=>a.id.startsWith('reward_')).length===4,'four prizes participate in depth order');check(actors.every((a,i)=>i===0||actors[i-1].depth<=a.depth),'NPC and prize depth sort');check(actors.find(a=>a.id==='reward_grand').depth===t.depthRegions.find(o=>o.id==='premio_mayor').depth,'trophy uses pedestal ground depth');await new Promise(r=>setTimeout(r,250));check(document.getElementById('journalPrizeCount').textContent==='4/4','journal reflects four claimed rewards');check(document.querySelectorAll('.inventory-item.owned').length===6&&document.querySelectorAll('.journal-prize img').length===4,'inventory and reward art reflect adventure state');check(document.querySelectorAll('.journal-prize.claimed').length===4,'four visible reward states');check(t.rank.length===0,'temporary session never registers ranking');t.saveGame();check(localStorage.getItem('aula-ei:event:paco:v9:11111111-1111-4111-8111-111111111111:save')==='legacy-snapshot'&&localStorage.getItem('aula-ei:event:paco:v9:11111111-1111-4111-8111-111111111111:ranking')==='legacy-ranking','historical storage untouched');t.resetTestMission('library');check(t.scene==='library'&&t.progress.missions.library.start===null&&!t.christmasLit()&&Object.values(t.progress.library.search).every(x=>x===0)&&t.errand('cat')===0&&t.errand('apple')===0&&t.appleStage()===0&&!t.carolerUnlocked(),'individual reset restores props, errands and lights');check(t.progress.missions.workshop.end!==null&&t.progress.missions.office.end!==null&&!t.progress.grandClaimed,'individual reset preserves other missions and locks trophy');t.resetTestRun();check(t.scene==='campus'&&Object.values(t.progress.missions).every(m=>m.start===null),'full test reset');return out
  })()`,200000) // One CDP request runs the entire campaign, including all three missions.
  checks.forEach(x=>console.log('PACO OK:',x))
  await cdp('Page.reload')
  for(let i=0;i<160;i++){if(await evaluate("Boolean(window.pacoTest?.ready && Object.values(window.pacoTest.progress.missions).every(m=>m.start===null) && !window.pacoTest.progress.grandClaimed)").catch(()=>false))break;if(i===159)throw Error('Temporary test did not restart clean');await sleep(100)}
  console.log('PACO OK: test mode starts clean after reload')
  const doorChecks=await evaluate(`(async()=>{const t=window.pacoTest,results=[];const check=(v,m)=>{if(!v)throw Error(m);results.push(m)};const outside=(z,x,y)=>x<z.x||x>z.x+z.w||y<z.y||y>z.y+z.h;
  const jump=(scene)=>{const dialog=document.getElementById('missionDialog');if(dialog.open)dialog.close();t.changeScene(scene);t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);t.render()};
  const reachable=(scene,z)=>{const s=t.portalSpec(z.id),cy=z.y+z.h/2,cx=z.x+z.w/2;for(let dy=0;dy<=100;dy+=4)for(const dx of [0,-20,20,-40,40,-60,60,-80,80]){const x=cx+dx,y=cy+s.side*dy;if(!outside(z,x,y)||t.isBlocked(x,y)||!t.portalApproach(z,x,y))continue;t.setPlayer(x,y,s.side===1?'up':'down');if(t.zone()?.id===z.id)return{x,y}}return null};
  for(const scene of Object.keys(t.scenes)){jump(scene);for(const z of t.map.interactions.filter(z=>t.portalSpec(z.id))){const spec=t.portalSpec(z.id),[l,top,r,b]=spec.solid;
    check(t.portalSolidAt((l+r)/2,(top+b)/2)&&t.isBlocked((l+r)/2,(top+b)/2),'solid portal '+scene+'/'+z.id);
    const pt=reachable(scene,z);check(!!pt,'expanded interaction outside original rectangle '+scene+'/'+z.id);
    check(t.portalDistance(z,pt.x,pt.y)>0,'nonzero expanded range '+scene+'/'+z.id);
    check(!t.portalApproach(z,(l+r)/2,(top+b)/2),'cannot activate from solid door '+scene+'/'+z.id);
    const ax=(l+r)/2,ay=spec.side===1?b+18:top-18;if(!t.isBlocked(ax,ay)){t.setPlayer(ax,ay,spec.side===1?'up':'down');for(let i=0;i<12;i++)t.move(0,-spec.side,.05);check(!t.portalSolidAt(t.player.x,t.player.y),'walking cannot cross closed portal '+scene+'/'+z.id)}
  }}
  // Real interactions, not teleporting through the threshold.
  for(const [id,dest] of [['biblioteca','library'],['taller','workshop'],['oficinas','office1'],['centro','hub']]){
    jump('campus');const z=t.map.interactions.find(z=>z.id===id);check(!!reachable('campus',z),'entrance usable '+id);t.interact();check(!!t.transition,'door starts transition '+id);
    for(let i=0;i<50&&t.transition;i++){await new Promise(r=>setTimeout(r,50));if(t.transition&&Number(document.getElementById('fade').style.opacity)<.99)check(!t.portalSolidAt(t.player.x,t.player.y),'visible foot stays outside solid door '+id)}
    check(t.scene===dest&&!t.transition&&!t.isBlocked(t.player.x,t.player.y),'safe arrival '+dest);
    const exit=t.map.interactions.find(z=>z.id==='salida');check(!!reachable(dest,exit),'exit usable '+dest);t.interact();for(let i=0;i<50&&t.transition;i++)await new Promise(r=>setTimeout(r,50));check(t.scene==='campus'&&!t.transition&&!t.isBlocked(t.player.x,t.player.y),'safe return '+dest)
  }
  return results.length})()`)
  assert(doorChecks>=50,'door interaction and collision coverage')
  console.log('PACO OK: '+doorChecks+' expanded door, solid threshold and transition checks')
  const interactionAudit=await evaluate(`(()=>{const t=window.pacoTest,results=[];for(const scene of Object.keys(t.scenes)){t.changeScene(scene);t.setPlayer(t.map.spawn.x,t.map.spawn.y,t.map.spawn.direction);for(const z of t.map.interactions.filter(z=>!t.portalSpec(z.id))){let point=null;for(let dy=-44;dy<=z.h+44&&!point;dy+=6)for(let dx=-44;dx<=z.w+44;dx+=6){const x=z.x+dx,y=z.y+dy;if(t.portalDistance(z,x,y)<=0||t.portalDistance(z,x,y)>44||t.isBlocked(x,y))continue;if(t.objectApproach(z,x,y)){point={x,y};break}}if(!point)throw Error('No expanded reachable approach '+scene+'/'+z.id);if(t.objectApproach(z,z.x-150,z.y-150))throw Error('Interaction allowed outside range '+scene+'/'+z.id);results.push(scene+'/'+z.id)}for(const o of t.map.collisions){const cx=o.points.reduce((a,p)=>a+p[0],0)/o.points.length,cy=o.points.reduce((a,p)=>a+p[1],0)/o.points.length;if(t.staticFootprintBlocked(cx,cy)&&!t.isBlocked(cx,cy))throw Error('Solid furniture not blocked '+scene+'/'+o.id)}for(const n of t.sceneNPCs().filter(n=>!n.item)){if(!t.isBlocked(n.x,n.y))throw Error('NPC not solid '+n.id);let expanded=false;for(let r=n.talkRadius+4;r<=n.talkRadius+18&&!expanded;r+=4)for(let i=0;i<24;i++){const x=n.x+r*Math.cos(i*Math.PI/12),y=n.y+r*Math.sin(i*Math.PI/12);if(t.actorApproach(n,x,y)){expanded=true;break}}if(!expanded)throw Error('No expanded NPC interaction '+scene+'/'+n.id)}}return results})()`)
  assert(interactionAudit.length>=40,'expanded object interaction coverage')
  console.log('PACO OK: '+interactionAudit.length+' station/object approaches plus NPC and solid furniture checks')
  const routes=await evaluate(`(()=>{
    const t=window.pacoTest,results=[];
    for(const scene of Object.keys(t.scenes)){
      t.changeScene(scene);
      const start=t.map.spawn,queue=[[start.x,start.y]],seen=new Set(),pending=new Set(t.map.interactions);
      // Walk a six-pixel grid from the actual arrival, not isolated station teleports.
      for(let i=0;i<queue.length&&pending.size;i++){
        const [x,y]=queue[i];
        for(const z of pending)if(t.portalDistance(z,x,y)<(scene.startsWith('office')?20:40)&&t.objectApproach(z,x,y)){
          t.setPlayer(x,y,'down');
          if(t.zone()?.id===z.id)pending.delete(z);
        }
        for(const [nx,ny] of [[x+6,y],[x-6,y],[x,y+6],[x,y-6]]){
          const key=ny*1408+nx;
          if(seen.has(key))continue;
          seen.add(key);
          if(!t.isBlocked(nx,ny))queue.push([nx,ny]);
        }
      }
      if(pending.size)throw Error(scene+' disconnected: '+[...pending].map(z=>z.id));
      results.push(t.map.interactions.length);
    }
    return results;
  })()`)
  console.log('PACO OK: all stations connected to entry '+routes.join('/'))

  const campusChecks=await evaluate(`(()=>{
    const t=window.pacoTest,results=[];
    const check=(condition,label)=>{if(!condition)throw Error(label);results.push(label)};
    for(const [hour,key] of [['00:00','night'],['06:59','night'],['07:00','dawn'],['08:59','dawn'],['09:00','day'],['14:59','day'],['15:00','sunset'],['17:29','sunset'],['17:30','night'],['23:59','night']]){
      check(CampusWeather.period(new Date('2026-12-15T'+hour+':00-05:00'))===key,'Bogota '+hour+' '+key);
    }
    check(PacoAvatar.clean({suit:'invalid'}).suit==='classic'&&PacoAvatar.clean().sex==='man','legacy avatar fallback');
    check(PacoAvatar.validName('   ')==='PACO'&&PacoAvatar.validName('  María José  ')==='María José','safe display names');
    const pos=[player.x,player.y,t.isBlocked(player.x,player.y)].join();
    pose('bend');for(let n=0;n<20;n++)advancePose(1/60,false);
    check(motion.low>.95&&!sprinting(),'crouch lowers the body');
    const press=(key,repeat=false)=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key,repeat,bubbles:true}));
    press('ArrowUp');press('b');press('ArrowUp',true);
    check(!keys.has('up')&&motion.dance,'B interrupts an existing stride');
    for(let n=0;n<20;n++)advancePose(1/60,false);
    check(motion.beat>.95&&motion.low<.05,'dance replaces crouching');
    advancePose(.016,true);
    check(!motion.dance&&pos===[player.x,player.y,t.isBlocked(player.x,player.y)].join(),'movement exits dance without teleporting');
    t.progress.exploration.runLearned=true;pose('run');check(sprinting(),'touch sprint after training');
    releaseMovement();check(!sprinting()&&!motion.beat&&!motion.low,'blur clears avatar controls');
    const model=document.createElement('canvas');model.width=100;model.height=120;
    const painter=model.getContext('2d',{willReadFrequently:true});painter.translate(50,115);painter.scale(.24,.24);
    for(const mode of ['walk','run','dance']){
      const poses=new Set();
      for(let n=0;n<60;n++){
        painter.clearRect(-203,-477,410,484);
        PacoAvatar.draw(painter,{sex:'woman',suit:'marine'},'right',mode,n/60,n/60);
        const pixels=painter.getImageData(0,0,100,120).data;
        let hash=0;for(let j=0;j<pixels.length;j+=4)hash=(hash*31+pixels[j])|0;
        poses.add(hash);
      }
      check(poses.size>50,mode+' continuous motion at 60 samples per cycle');
    }
    const faces=new Set(),outfits=new Set();
    for(const sex of ['woman','man']){
      const group=PacoAvatar.people[sex];
      check(group.length===3&&new Set(group.map(v=>v.tone)).size===3&&group.filter(v=>v.specs).length===1,sex+' roster and glasses');
      for(let index=0;index<3;index++){
        const style=PacoAvatar.clean({sex,model:index});
        for(const dir of ['up','left','right','down'])for(const action of ['idle','walk','run','crouch','dance']){
          painter.clearRect(-210,-480,420,500);
          PacoAvatar.draw(painter,style,dir,action,.28,1.15,action==='crouch'?1:0);
          if(!painter.getImageData(20,10,60,105).data.some(v=>v))throw Error('Missing '+sex+index+dir+action);
        }
        faces.add(painter.getImageData(26,20,48,48).data.join());
        for(const suit of ['classic','marine','field','festive'])for(const pants of ['navy','sand','forest'])for(const boots of ['graphite','honey','coffee']){
          const look=PacoAvatar.clean({sex,model:index,suit,pants,boots});
          painter.clearRect(-210,-480,420,500);
          PacoAvatar.draw(painter,look,'down','idle',0,1);
          const pixels=painter.getImageData(18,5,64,112).data;
          let key=0;for(let j=0;j<pixels.length;j+=4)key=(key*31+pixels[j])|0;
          outfits.add(key);
        }
      }
    }
    check(faces.size===6,'six distinct avatars in 120 directional poses');
    check(outfits.size===216,'216 distinct wardrobe combinations');
    const sky=document.getElementById('campusSky'),season=document.getElementById('campusSeason');
    t.changeScene('campus');t.setPlayer(704,728,'up');
    const signatures=new Set();
    for(const style of ['normal','winter'])for(const time of ['dawn','day','sunset','night']){
      sky.value=time;season.value=style;t.render();
      const a=campusFrame.art,ctx=a.getContext('2d');
      const sample=[...ctx.getImageData(720,660,12,5).data,...ctx.getImageData(726,111,12,5).data].join();
      signatures.add(sample);
      check(campusFrame.sky===time&&campusFrame.winter===(style==='winter')&&!t.isBlocked(704,728),'campus '+style+' '+time);
    }
    check(signatures.size===8,'eight distinct campus plates');
    {
      const target=document.createElement('canvas');target.width=target.height=160;
      const c=target.getContext('2d',{willReadFrequently:true});
      const pose=g=>{g.fillStyle='#ff2000';g.fillRect(74,19,12,60)};
      const pixel=(x,y)=>c.getImageData(x,y,1,1).data;
      const cast=(sky,winter=false,quality='hd',regions=[])=>{
        c.clearRect(0,0,160,160);
        PacoLighting.actorShadow(c,null,80,79,13,5,quality,{sky,winter},pose,regions);
      };
      cast('dawn');
      const morning=pixel(114,96);
      check(morning[3]>30&&!pixel(42,97)[3],'sunrise casts east from the feet');
      cast('sunset',true);
      check(pixel(42,97)[3]>30&&!pixel(114,96)[3],'winter sunset casts west');
      const inverse=new Path2D();inverse.rect(0,0,160,160);inverse.rect(100,90,35,24);
      cast('dawn',false,'hd',[{minX:100,maxX:135,minY:90,maxY:114,inverse}]);
      check(!pixel(114,96)[3]&&pixel(80,79)[3],'raised scenery masks projected shade');
      cast('dawn',false,'eco');
      check(!pixel(114,96)[3]&&pixel(80,79)[3],'eco keeps contact shade');
      const contactMask=new Path2D();contactMask.rect(0,0,160,160);contactMask.rect(80,65,40,30);
      cast('dawn',false,'eco',[{minX:80,maxX:120,minY:65,maxY:95,inverse:contactMask}]);
      check(!pixel(84,79)[3]&&pixel(76,79)[3],'eco contact shadow also respects foreground masks');
      const litLayer={p:{windows:[[80,10,16,0,150]],lamps:[[80,30,90]]},material:{tint:'#fff4dc'},regions:[]};
      const near=PacoLighting.sampleLight(litLayer,null,80,79),far=PacoLighting.sampleLight(litLayer,null,150,145);
      check(near.warmth>far.warmth&&near.exposure>far.exposure,'local light falls off with distance');
      const occluded={...litLayer,regions:[{depth:90,minX:70,maxX:90,minY:60,maxY:90,points:[[70,60],[90,60],[90,90],[70,90]]}]};
      check(PacoLighting.sampleLight(occluded,null,80,79).warmth<near.warmth,'foreground masks direct sprite light');
      check(CampusWeather.lightAt({sky:'day',winter:false},700,700).exposure>CampusWeather.lightAt({sky:'night',winter:false},700,700).exposure,'day and night sprite exposure differ');
      c.clearRect(0,0,160,160);
      PacoLighting.paintActor(c,litLayer,null,80,79,'hd',pose);
      check(pixel(80,60)[3]&&!pixel(10,10)[3],'lighting preserves opaque sprite and transparent surroundings');
      const gray=g=>{g.fillStyle='#808080';g.fillRect(74,19,12,60)};
      c.clearRect(0,0,160,160);PacoLighting.paintActor(c,litLayer,null,80,79,'eco',gray);
      const plain=pixel(80,30)[0];
      c.clearRect(0,0,160,160);PacoLighting.paintActor(c,litLayer,null,80,79,'hd',gray);
      check(pixel(80,30)[0]-plain>=18,'cinematic sprite illumination has a measurable highlight');
      check(!pixel(10,10)[3],'strong sprite lighting preserves alpha');
      c.clearRect(0,0,160,160);
      const pane={p:{floor:[0,0,160,160],windows:[[0,0,12,200,200]],lamps:[]},gloss:()=>.33};
      c.clearRect(0,0,160,160);
      PacoLighting.actorShadow(c,pane,80,79,13,5,'hd',null,pose);
      check(pixel(80,92)[0]>200&&pixel(80,92)[3]>pixel(80,111)[3]&&!pixel(80,120)[3],'colored reflection fades with depth');
    }
    const atlas=CampusNature.sprites(),ac=atlas.getContext('2d');
    check(atlas===CampusNature.sprites(),'shared koi atlas');
    const skins=new Set();
    for(let k=0;k<4;k++){
      const poses=new Set();
      for(let i=0;i<40;i++){
        const pixels=ac.getImageData(i*48,k*48,48,48).data;
        poses.add(pixels.join());
        if(!i)skins.add(pixels.join());
      }
      check(poses.size>=32,'articulated koi '+k);
    }
    check(skins.size===4,'four distinct koi markings');
    const gust=CampusNature.gust;
    check(Math.abs(gust(231,409,2)-gust(436,409,3))<1e-6,'wind travels east across crowns');
    const sampleCanvas=document.createElement('canvas');
    sampleCanvas.width=240;sampleCanvas.height=130;
    const sc=sampleCanvas.getContext('2d');
    const sampleMotion=(x,y,time,reduced)=>{
      sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,240,130);
      sc.translate(-x,-y);
      CampusWeather.ground(sc,reduced?0:time,false,reduced,campusFrame,0);
      return sc.getImageData(0,0,240,130).data.join();
    };
    for(const [x,y,label] of [[970,750,'pond'],[70,350,'canopy']]){
      check(sampleMotion(x,y,1,false)!==sampleMotion(x,y,2,false),label+' changes over time');
      check(sampleMotion(x,y,1,true)===sampleMotion(x,y,2,true),label+' reduced motion');
    }
    // Compare pose, position and opacity of actual fish, tree and leaf draws.
    // The night palette must not affect motion, including during a hammer hit.
    function motionTrace(frame,eco,time){
      const calls=[],draw=sc.drawImage;
      sc.setTransform(1,0,0,1,0,0);
      sc.drawImage=function(image,...args){
        if(args.length===8)calls.push([image.width,...args,...sc.getTransform().toFloat64Array(),sc.globalAlpha]);
        draw.call(sc,image,...args);
      };
      try{CampusWeather.ground(sc,time,eco,false,frame,3)}
      finally{sc.drawImage=draw}
      return JSON.stringify(calls);
    }
    for(const season of ['normal','winter']){
      const day=CampusWeather.frame(t.scenes.campus,false,0,'day',season);
      const night=CampusWeather.frame(t.scenes.campus,false,0,'night',season);
      for(const eco of [false,true]){
        const pose=motionTrace(night,eco,2);
        check(pose===motionTrace(day,eco,2)&&pose!==motionTrace(night,eco,3),'day/night motion parity '+season+' eco='+eco);
      }
    }
    check(!t.christmasLit(),'preview does not change the musical quest');
    sky.value=season.value='auto';t.render();
    check(!campusFrame.winter,'normal campus before carols');
    const song=t.progress.library.song;
    t.progress.library.song=1;t.render();
    check(campusFrame.winter,'music unlocks Christmas');
    const start=campusFrame.seconds;
    CampusWeather.frame(t.scenes.campus,true,.05,'auto','auto');
    check(campusFrame.seconds>start,'snow accumulates on campus');
    t.progress.library.song=song;t.render();
    return results;
  })()`)
  for(const label of campusChecks)console.log('PACO OK: '+label)
  const upperChecks=await evaluate(`(()=>{
    const t=window.pacoTest,c=document.getElementById('game'),g=document.getElementById('graphicsQuality');
    const ctx=c.getContext('2d'),out=[];
    const check=(condition,label)=>{if(!condition)throw Error(label);out.push(label)};
    const quality=value=>{g.value=value;g.dispatchEvent(new Event('change'));t.render()};
    t.changeScene('library2');t.setPlayer(740,925,'down');
    check(t.zone()?.id==='library_balcony','balcony can be reached and inspected');
    t.interact();check(document.getElementById('missionTitle').textContent.includes('Balcón'),'balcony presents a distinct interaction');
    document.getElementById('missionDialog').close();
    check(t.isBlocked(740,968)&&!t.isBlocked(740,938),'railing blocks the balcony drop');
    for(let i=0;i<20;i++)t.move(0,1,.05);
    check(t.player.y<952,'movement cannot cross the balcony edge');
    check(t.isBlocked(428,950)&&!t.isBlocked(420,950),'boot clearance at west post');
    check(t.isBlocked(979,950)&&!t.isBlocked(988,950),'boot clearance at east post');
    check(!t.isBlocked(704,944)&&t.isBlocked(704,950),'boot clearance at central rail');
    const sample=document.createElement('canvas');
    sample.width=1408;sample.height=1056;
    const painter=sample.getContext('2d',{willReadFrequently:true});
    const visible=(x,y)=>painter.getImageData(x,y,1,1).data[3]===255;
    function silhouette(foot){
      painter.clearRect(0,0,1408,1056);
      painter.save();
      pacoClipActor(painter,t.depthRegions,foot,{left:552,right:598,top:foot-82,bottom:foot});
      painter.fillRect(552,foot-82,46,82);
      painter.restore();
    }
    silhouette(947);
    check(visible(575,880)&&!visible(575,922)&&!visible(575,944)&&visible(587,944),'head above rail, legs behind posts and visible through gaps');
    silhouette(908);
    check(visible(575,906),'feet stay visible before reaching the rail');
    check(t.isBlocked(1064,865)&&t.isBlocked(1269,865)&&!t.isBlocked(1168,866)&&t.isBlocked(1168,915),'stair treads are accessible between solid rails');
    t.setPlayer(260,517,'up');t.interact();
    check(document.getElementById('missionTitle').textContent.includes('Catálogo'),'the archive catalogue opens');
    const record=[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Registro de sala');
    check(Boolean(record),'catalogue includes its local investigation');
    record.click();check(document.getElementById('missionTitle').textContent==='Registro de sala','catalogue entry shows its authored clue');
    document.getElementById('missionDialog').close();
    const zoom=document.getElementById('zoom');zoom.value='1';zoom.dispatchEvent(new Event('change'));
    t.setPlayer(705,650,'down');
    const pixel=()=>[...ctx.getImageData(Math.floor(c.width*.47),Math.floor(c.height*.29),1,1).data].join(',');
    quality('eco');const eco=pixel();quality('hd');check(pixel()!==eco,'quality changes the composited lighting');
    quality('auto');zoom.value='1.65';zoom.dispatchEvent(new Event('change'));
    return out;
  })()`);
  for(const label of upperChecks)console.log('PACO OK: '+label);
  for(const [width,height] of [[1920,1080],[2560,1440],[3840,2160]]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await sleep(150);
    const actual=await evaluate(`(()=>{
      const g=document.getElementById('graphicsQuality'),c=document.getElementById('game');
      g.value='hd';g.dispatchEvent(new Event('change'));pacoTest.render();
      return [c.width,c.height];
    })()`);
    assert.deepEqual(actual,[width,height],'native library resolution');
  }
  console.log('PACO OK: native Full HD, QHD and 4K library buffers');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await evaluate("const quality=document.getElementById('graphicsQuality');quality.value='auto';quality.dispatchEvent(new Event('change'))");

  for(const scene of ['library','library2','workshop','warehouse','office1','office2','office3','hub']){
    const delta=await evaluate(`(()=>{pacoTest.changeScene(${JSON.stringify(scene)});pacoTest.render();
      const q=document.createElement('canvas');q.width=80;q.height=60;
      const c=q.getContext('2d',{willReadFrequently:true});
      c.drawImage(pacoTest.scenes[${JSON.stringify(scene)}].art,0,0,80,60);const base=c.getImageData(0,0,80,60).data;
      c.clearRect(0,0,80,60);c.drawImage(worldLighting.plate('auto'),0,0,80,60);const shaded=c.getImageData(0,0,80,60).data;
      let sum=0;for(let i=0;i<base.length;i+=4)sum+=Math.abs(base[i]-shaded[i])+Math.abs(base[i+1]-shaded[i+1])+Math.abs(base[i+2]-shaded[i+2]);
      return sum/(80*60*3);
    })()`);
    assert(delta>=4,'visible cinematic plate difference: '+scene+' ('+delta.toFixed(2)+')');
    console.log('PACO visual '+scene+': RGB mean difference '+delta.toFixed(2));
    await screenshot('visual-'+scene);
  }
  for(const season of ['normal','winter'])for(const period of ['dawn','day','sunset','night']){
    await evaluate("pacoTest.changeScene('campus');campusSeason.value="+JSON.stringify(season)+";campusSky.value="+JSON.stringify(period)+";pacoTest.render()");
    await screenshot('visual-campus-'+season+'-'+period);
  }
  await evaluate("campusSeason.value='auto';campusSky.value='auto';pacoTest.render()");
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
  await sleep(400)
  const layout=await evaluate(`(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+2,ratio:Math.abs(r.width/r.height-c.width/c.height),touch:document.querySelector('[data-dir]').getBoundingClientRect().width,full:r.width>=innerWidth*.99&&r.height>=innerHeight*.99}})()`)
  assert(layout.full,'mobile canvas must fill the viewport')
  assert(!layout.overflow,'mobile horizontal overflow')
  assert(layout.ratio<0.03,'canvas aspect ratio distorted')
  assert(layout.touch>=44,'touch targets too small')
  assert(await evaluate("document.getElementById('pacoMissionClock').getBoundingClientRect().right <= document.querySelector('.world-menu').getBoundingClientRect().left"),'mobile mission clock must not cover menu controls')
  const mobileDepth=await evaluate(`(()=>{const t=window.pacoTest,z=document.getElementById('zoom'),original=z.value;let count=0;for(const scene of Object.keys(t.scenes)){t.changeScene(scene);for(const value of ['1','1.65','2.2']){z.value=value;z.dispatchEvent(new Event('change'));for(const d of ['up','down','left','right']){t.setPlayer(t.map.spawn.x,t.map.spawn.y,d);t.render();count++}}}z.value=original;z.dispatchEvent(new Event('change'));return count})()`)
  assert.equal(mobileDepth,108,'mobile depth render coverage');
  console.log('PACO OK: 108 mobile scene/camera/direction renders')
  console.log('PACO OK: 390px mobile layout and touch targets')
  await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false})
  const persistentProfile='#profile=33333333-3333-4333-8333-333333333333'
  const savePrefix='aula-ei:event:paco:v10:33333333-3333-4333-8333-333333333333:'
  await load(url+'?qa=1&persist=1'+persistentProfile)
  assert.equal(await evaluate('window.pacoTest.testMode'),false,'production persistence enabled')
  await evaluate(`(()=>{openPause();showAvatar();avatarUI.avatarName.value='Sofía';roster.children[5].click();avatarUI.avatarSuit.value='field';avatarUI.avatarPants.value='forest';avatarUI.avatarBoots.value='honey';avatarUI.applyAvatar.click()})()`)
  await sleep(80)
  await evaluate(`(()=>{const t=window.pacoTest;t.changeScene('office1');t.setPlayer(t.map.spawn.x,t.map.spawn.y,'up');t.officeInteract({id:'office_reception'});document.querySelector('[data-process="records"]').click();document.getElementById('missionDialog').close();t.saveGame()})()`)
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('${savePrefix}save')).office.process`),'records','process selection saved')
  await cdp('Page.reload')
  for(let i=0;i<160;i++){if(await evaluate("Boolean(window.pacoTest?.ready && window.pacoTest.office.process==='records')").catch(()=>false))break;if(i===159)throw Error('Real progress not restored');await sleep(100)}
  assert.equal(await evaluate('window.pacoTest.scene'),'office1','position scene restored')
  assert.equal(await evaluate('window.pacoTest.docStep().id'),'interview','next objective restored')
  assert.deepEqual(await evaluate('[run.name,run.avatar.sex,run.avatar.suit,run.avatar.model,run.avatar.pants,run.avatar.boots]'),['Sofía','woman','field',2,'forest','honey'])
  assert.deepEqual(await evaluate('[PacoApprovedPlayer.loaded,PacoApprovedPlayer.names.length,PacoApprovedPlayer.frames,PacoApprovedPlayer.height(64)]'),[40,13,12,72]);
  assert.equal(await evaluate(`(()=>{
    const surface=document.createElement('canvas');surface.width=272;surface.height=362;
    const c=surface.getContext('2d',{willReadFrequently:true});
    const unique=new Set();
    for(const id of [0,10,11,12])for(const d of ['down','right','up','left'])for(let f=0;f<12;f++){
      c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,272,362);c.translate(136,345);
      if(!PacoApprovedPlayer.draw(c,id,d,'walk',f/12,0,0,0,320))throw Error('Missing walk frame');
      const pixels=c.getImageData(0,0,272,362).data;
      let hash=0,foot=-1;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]>=96){
        foot=Math.floor(i/(272*4));hash=(Math.imul(hash,31)+i+pixels[i-3])|0;
      }
      if(Math.abs(foot-344)>2)throw Error('Boot alignment '+id+'/'+d+'/'+f);
      unique.add(hash);
    }
    return unique.size;
  })()`),192,'four complete four-direction walk cycles');
  console.log('PACO OK: 192 walk poses with stable foot anchors')
  const poseChecks=await evaluate(`(()=>{const el=document.createElement('canvas');el.width=400;el.height=440;const c=el.getContext('2d',{willReadFrequently:true});
    function draw(action,low,visual){
      c.resetTransform();c.clearRect(0,0,400,440);c.translate(200,400);PacoApprovedPlayer.draw(c,0,'right',action,.25,0,low,0,280,visual);
      const pixels=c.getImageData(0,0,400,440).data;
      let top=440,bottom=-1,headX=0,count=0;
      for(let y=0;y<440;y++)for(let x=0;x<400;x++)if(pixels[(y*400+x)*4+3]>=96){
        top=Math.min(top,y);bottom=Math.max(bottom,y);
        if(y<180){headX+=x;count++;}
      }
      return {height:bottom-top+1,bottom,headX:headX/Math.max(1,count)};
    }
    const idleA=draw('idle',0,{idle:true,time:Math.PI/2/2.15}),idleB=draw('idle',0,{idle:true,time:3*Math.PI/2/2.15});
    const walk=draw('walk',0,{lean:0}),run=draw('run',0,{lean:1}),crouch=draw('walk',1,{lean:0});
    return {breath:idleA.height-idleB.height,anchor:Math.abs(idleA.bottom-idleB.bottom),lean:run.headX-walk.headX,crouch:walk.height-crouch.height,walkAnchor:Math.abs(walk.bottom-crouch.bottom)};
  })()`);
  assert(poseChecks.breath>=2&&poseChecks.anchor<=2,'breathing changes height while feet remain anchored');
  assert(poseChecks.lean>=4,'sprint has a distinct forward body posture');
  assert(poseChecks.crouch>=30&&poseChecks.walkAnchor<=3,'crouch gait stays lower with the same foot anchor');
  console.log('PACO OK: breathing, sprint posture and crouching gait with stable foot anchors');
  // Follow a patch of ground rather than counting poses. During support the
  // sole must stay at the same world position as the body advances.
  assert.equal(await evaluate(`(()=>{
    const el=document.createElement('canvas');el.width=440;el.height=360;
    const c=el.getContext('2d',{willReadFrequently:true});
    for(const [id,d,sign] of [[0,'right',1],[12,'left',-1]])for(const action of ['walk','run']){
      const stride=PacoMotion.stride(action==='run');
      const anchor=220+sign*(stride/4+11);
      for(const phase of [.08,.16,.25,.34,.42]){
        c.resetTransform();c.clearRect(0,0,440,360);
        c.translate(220+sign*stride*phase,345);
        PacoApprovedPlayer.draw(c,id,d,action,phase,0,0,0,326);
        const row=c.getImageData(anchor-9,340,19,1).data;
        for(let i=3;i<row.length;i+=4)if(row[i]<160)throw Error('Sliding sole '+d+' '+action+' '+phase);
      }
    }
    return true;
  })()`),true,'stationary support foot in world space')
  await evaluate(`(()=>{openPause();showAvatar();approvedVariant.value='8';avatarUI.applyAvatar.click()})()`);
  assert.equal(await evaluate('run.playerVariant'),8);

  console.log('PACO OK: name and wardrobe restored with mission')
  const realSnapshot=await evaluate(`localStorage.getItem('${savePrefix}save')`)
  await load(url+'?qa=1&persist=1&view=final'+persistentProfile+'&final=1')
  const finaleState=()=>evaluate(`(()=>{const t=window.pacoTest;return {preview:t.finalPreview,practice:t.progress.practice,grand:t.progress.grandClaimed,lights:t.christmasLit(),document:t.docReady(),missions:Object.values(t.progress.missions).every(m=>m.claimed),workshop:t.log.done,office:t.office.done}})()`)
  const expectedFinale={preview:true,practice:true,grand:true,lights:true,document:true,missions:true,workshop:true,office:true}
  assert.deepEqual(await finaleState(),expectedFinale,'preview fully completed and all effects unlocked')
  await cdp('Page.reload')
  for(let i=0;i<160;i++){if(await evaluate("Boolean(window.pacoTest?.ready && window.pacoTest.finalPreview && window.pacoTest.progress.grandClaimed)").catch(()=>false))break;if(i===159)throw Error('Preview not restored');await sleep(100)}
  assert.deepEqual(await finaleState(),expectedFinale,'all finale effects survive reload')
  assert.deepEqual(JSON.parse(await evaluate(`localStorage.getItem('${savePrefix}save')`)),JSON.parse(realSnapshot),'preview leaves every value of real save untouched')
  assert.equal(await evaluate(`localStorage.getItem('${savePrefix}ranking')`),null,'final preview creates no real ranking entry')
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('${savePrefix}final-preview:save')).run.practice`),true,'preview saved separately as practice')
  await load(url+'?qa=1&persist=1'+persistentProfile)
  assert.equal(await evaluate('window.pacoTest.office.process'), 'records','normal run resumes after preview')
  assert.equal(await evaluate('window.pacoTest.progress.grandClaimed'),false,'preview did not win normal run')
  console.log('PACO OK: real persistence, preview isolation, restored mission')

}finally{
  ws?.close();proc.kill('SIGTERM');await sleep(300);await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}).catch(()=>{})
}
