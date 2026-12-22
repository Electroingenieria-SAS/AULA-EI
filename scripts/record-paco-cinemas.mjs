
import {spawn,spawnSync} from 'node:child_process';
import {mkdtemp,readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const [chrome,url]=process.argv.slice(2);
if(!chrome||!url)throw Error('Usage: record-paco-campaign.mjs chrome localUrl');
const outDir=resolve('paco-cinemas');await mkdir(outDir,{recursive:true});
const work=await mkdtemp(join(tmpdir(),'paco-capture-'));
let chromeProc;
let ws,cdp,rec=false,frames=[],failure=null,report={mode:'QA cinematic screening; winter selected manually and final-preview function invoked; no ranking',media:'Original approved Canva videos; opening, winter and ending must play fully; no substitute',completed:null,notes:[]};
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
 const movieCheck=async(label)=>ev(`(async()=>{const wait=ms=>new Promise(r=>setTimeout(r,ms)),v=document.querySelector('video.paco-cinematic-video');if(!v)throw Error('Missing approved film: '+${JSON.stringify(label)});for(let i=0;i<100&&v.readyState<2&&!v.error;i++)await wait(100);if(v.error||!v.duration||!Number.isFinite(v.duration))throw Error('Unavailable approved film: '+${JSON.stringify(label)});const duration=v.duration,src=v.currentSrc,rect=v.getBoundingClientRect();const viewport={x:rect.x,y:rect.y,w:rect.width,h:rect.height,vw:innerWidth,vh:innerHeight};if(Math.abs(rect.x)>2||Math.abs(rect.y)>2||Math.abs(rect.width-innerWidth)>2||Math.abs(rect.height-innerHeight)>2)throw Error('Film is not full viewport '+JSON.stringify(viewport));await v.play();const started=(performance.timeOrigin+performance.now())/1000-v.currentTime;let max=0;for(let i=0;i<600&&v.isConnected;i++){max=Math.max(max,v.currentTime);await wait(100)}if(v.isConnected)throw Error('Film did not finish');if(max<duration-.75)throw Error('Film stopped early');return {label:${JSON.stringify(label)},duration,max,src,started,viewport}})()`);
 const spawnBefore=await ev("({x:pacoTest.player.x,y:pacoTest.player.y,scene:pacoTest.scene})");report.opening=await movieCheck('Opening');await sleep(1800);const spawnAfter=await ev("({x:pacoTest.player.x,y:pacoTest.player.y,scene:pacoTest.scene})");if(JSON.stringify(spawnBefore)!==JSON.stringify(spawnAfter))throw Error('Player shifted during opening');report.spawnPreserved=spawnAfter;
 const playable=async(label)=>{
  const before=await ev("(()=>{const c=document.getElementById('game'),r=c.getBoundingClientRect(),p=window.pacoTest.player;return {x:p.x,y:p.y,canvas:{x:r.left,y:r.top,w:r.width,h:r.height},modal:document.querySelectorAll('dialog[open]').length,overlay:document.querySelectorAll('.paco-pixel-dissolve').length,focus:document.activeElement?.id,scene:window.pacoTest.scene}})()");
  if(before.modal||before.overlay||before.focus!=='game')throw Error(label+' did not restore gameplay '+JSON.stringify(before));
  let after,distance=0;
  for(const [fx,fy] of [[.5,.27],[.5,.60],[.55,.43]]){
  const x=before.canvas.x+before.canvas.w*fx,y=before.canvas.y+before.canvas.h*fy;
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
  await sleep(1600);
  after=await ev("(()=>{const p=window.pacoTest.player;return {x:p.x,y:p.y,modal:document.querySelectorAll('dialog[open]').length,overlay:document.querySelectorAll('.paco-pixel-dissolve').length}})()");
  distance=Math.hypot(before.x-after.x,before.y-after.y);
  if(distance>=4||after.modal||after.overlay)break;
  }
  if(distance<4||after.modal||after.overlay)throw Error(label+' movement not restored '+JSON.stringify({before,after,distance}));
  return {label,scene:before.scene,distance,before,after}
 };
 report.openingPlayable=await playable('Opening');
 // Seed only the first two collected scores in isolated QA. Perform the
 // real piano interaction and wait for the actual timed musical completion.
 await ev("changeScene('library');setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);pacoTest.progress.library.guide=true;pacoTest.progress.library.search.books=2;pacoTest.progress.library.search.bench=2;pacoTest.startMission('library');pacoTest.libraryChallenge(map.interactions.find(z=>z.id==='piano'));");
 const concert=await ev("(async()=>{const t=pacoTest,c=t.carols[0];if(!t.pianoAvailable()||document.getElementById('pianoSheetPanel').hidden)throw Error('First score unavailable');for(const i of c.notes.slice(0,t.pianoManualCount(c)))document.getElementById('pianoKeys').children[i].click();if(!t.pianoPlaying())throw Error('Concert did not start');for(let i=0;i<400&&t.pianoPlaying();i++)await new Promise(r=>setTimeout(r,100));return {scene:t.scene,song:t.progress.library.song,playing:t.pianoPlaying(),video:document.querySelector('video.paco-cinematic-video')?.currentSrc,season:effectiveSeason()}})()");
 if(concert.scene!=='library'||concert.song!==1||concert.playing||!concert.video?.includes('season-winter')||concert.season!=='winter')throw Error('Winter film failed to start immediately in library '+JSON.stringify(concert));
 report.winterTrigger=concert;
 report.winter=await movieCheck('Winter transition');await sleep(1700);
 report.winterGuide=await ev("document.getElementById('missionTitle').textContent");
 if(!report.winterGuide.includes('Noche de paz'))throw Error('Post-concert guide missing');
 report.winterFirstFrame=await ev("[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Iniciar búsqueda').click();changeScene('campus');setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);render();({scene:pacoTest.scene,renderedSnow:campusFrame?.winter===true,instantSnow:campusFrame?.mix===1,video:!!document.querySelector('video.paco-cinematic-video')})");
 if(report.winterFirstFrame.scene!=='campus'||!report.winterFirstFrame.renderedSnow||!report.winterFirstFrame.instantSnow||report.winterFirstFrame.video)throw Error('First campus frame must already show snow: '+JSON.stringify(report.winterFirstFrame));
 await sleep(2000);report.winterCampus=await ev("({scene:pacoTest.scene,season:effectiveSeason(),snow:christmasLit(),renderedSnow:campusFrame?.winter===true,instantSnow:campusFrame?.mix===1,video:!!document.querySelector('video.paco-cinematic-video')})");
 if(report.winterCampus.scene!=='campus'||report.winterCampus.season!=='winter'||!report.winterCampus.snow||!report.winterCampus.renderedSnow||!report.winterCampus.instantSnow||report.winterCampus.video)throw Error('Campus must be snowy without replaying the film');
 report.winterPlayable=await playable('Winter');
 await ev("changeScene('hub');setPlayer(map.spawn.x,map.spawn.y,map.spawn.direction);render();previewFinale()");
 await sleep(700);report.finale=await movieCheck('Finale');await sleep(4500);
 report.congratulations=await ev("document.getElementById('missionTitle').textContent");
 if(!report.congratulations.includes('Felicitaciones'))throw Error('Final greeting missing');
 await ev("[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Seguir explorando').click()");await sleep(1000);report.finaleResumed=await ev("!document.querySelector('dialog[open]')&&document.activeElement?.id==='game'");if(!report.finaleResumed)throw Error('Finale did not restore exploration');
 // Re-open the same real finale to independently verify terminating the adventure.
 await ev("previewFinale()");await sleep(700);report.finaleReplay=await movieCheck('Finale replay');await sleep(1300);
 const title=await ev("document.getElementById('missionTitle').textContent");
 if(!title.includes('PACO QA'))throw Error('Player name missing from congratulations: '+title);
 report.finalPlayerName=title;
 await ev("[...document.querySelectorAll('#logOptions button')].find(b=>b.textContent==='Terminar aventura').click()");await sleep(1000);
 report.finaleTerminated=await ev("document.getElementById('pacoLaunch').open&&!document.querySelector('#missionDialog[open]')&&!document.querySelector('video.paco-cinematic-video')");
 if(!report.finaleTerminated)throw Error('Finale did not return to the title screen');
 console.log(JSON.stringify(report,null,2));

}catch(e){failure=e.stack||e.message;console.error(failure)}
finally{
 rec=false;if(cdp)await cdp('Page.stopScreencast').catch(()=>{});if(ws)ws.close();chromeProc?.kill();
 report.frames=frames.length;report.error=failure||report.error||null;
 await writeFile(join(outDir,'validacion.json'),JSON.stringify(report,null,2));
 if(frames.length>2){
  const lines=[];for(let i=0;i<frames.length;i++){const duration=i+1<frames.length?Math.min(2,Math.max(.055,frames[i+1].time-frames[i].time)):.3;lines.push("file '"+frames[i].file+"'",'duration '+duration.toFixed(4))}lines.push("file '"+frames.at(-1).file+"'");
  const list=join(work,'frames.txt');await writeFile(list,lines.join('\n'));
  // Full normal-speed playback, including unskipped approved cinematic scenes.
  const audioMarks=[report.opening,report.winter,report.finale,report.finaleReplay].filter(x=>x?.started);const audioArgs=[];for(const x of audioMarks)audioArgs.push('-i',resolve('public/events/paco/assets/films',new URL(x.src).pathname.split('/').pop()));const delay=audioMarks.map((x,i)=>'['+(i+1)+':a]adelay='+Math.max(0,Math.round((x.started-frames[0].time)*1000))+':all=1[a'+i+']').join(';');const mix=audioMarks.map((_,i)=>'[a'+i+']').join('')+'amix=inputs='+audioMarks.length+':normalize=0,apad[aout]';const audioMap=audioMarks.length?['-filter_complex',delay+';'+mix,'-map','0:v','-map','[aout]','-c:a','aac','-b:a','160k','-shortest']:[];const result=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',list,...audioArgs,'-vf','scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30','-c:v','libx264','-preset','ultrafast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',...audioMap,join(outDir,'PACO_cinematicas_en_el_juego.mp4')],{stdio:'inherit'});if(result.status!==0){console.error('MP4 encoding failed:',result.error?.message||result.status);process.exitCode=1}
 }
 await rm(work,{recursive:true,force:true});
 if(failure)process.exitCode=1;
}
