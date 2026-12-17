/* PACO audio mixer: scene music, positional ambience, and priority SFX. */
const PacoSound=(()=>{
 const base='./assets/audio/',themes={campus:'campus-theme',library:'library-theme',library2:'library-theme',workshop:'workshop-theme',warehouse:'workshop-theme',office1:'office-theme',office2:'office-theme',office3:'office-theme',hub:'hub-theme'};
 const effects={step:[1,.36,.21],greet:[2,.94,0],cat:[3,.42,6],talk:[4,.86,0],impact:[5,.58,.35],collect:[6,.58,.45],mission:[7,.68,2.8]};
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const shore=[[939,812],[955,765],[1019,746],[1102,704],[1180,673],[1238,628],[1280,611],[1357,614],[1368,706],[1329,725],[1274,749],[1234,767],[1220,787],[1227,806],[1231,841],[1207,870],[1153,889],[1103,881],[1031,869],[984,855]];
 function pondDistance(x,y){return shore.reduce((min,[a,b],i)=>{const [u,v]=shore[(i+1)%shore.length],dx=u-a,dy=v-b,k=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy));return Math.min(min,Math.hypot(x-a-k*dx,y-b-k*dy))},Infinity)}
 const loops=new Map(),cool=new Map(),near=new Set();let ctx,master,limiter,enabled=false,hidden=false,active=null,last=0,oldScene='',oldPos=null,walk=0,step=0,talk=0,oldPage='',lastCat=0;
 let natural=null,noise=null,nextAccent=0,accent=0,wasChanging=false,lastUi=0,lastStep=0,surfaceCanvas=null,stepSurface='tile',lastFoley=0;const naturalShots=new Set();
 function noiseBuffer(){if(noise)return noise;const length=Math.floor(ctx.sampleRate*3);noise=ctx.createBuffer(1,length,ctx.sampleRate);const data=noise.getChannelData(0);let pink=0;for(let i=0;i<length;i++){const white=Math.random()*2-1;pink=.93*pink+.07*white;data[i]=white*.54+pink*.46}return noise}
 function naturalLoop(type,hz,q){const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=noiseBuffer();source.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(master);source.start();return {source,filter,gain}}
 function ensureNature(){if(natural)return true;try{natural={wind:naturalLoop('lowpass',490,.65),water:naturalLoop('bandpass',1550,.62)};return true}catch(e){console.warn('PACO: capa ambiental no disponible',e);return false}}
 function natureMix(wind,water,t){if(!natural&&wind<=0&&water<=0)return;if(!ensureNature())return;const gust=.76+.24*Math.sin(t*.00081)+.12*Math.sin(t*.00193);natural.wind.filter.frequency.setTargetAtTime(430+220*gust,ctx.currentTime,.25);natural.wind.gain.gain.setTargetAtTime(wind*gust,ctx.currentTime,.12);natural.water.gain.gain.setTargetAtTime(water*(.93+.07*Math.sin(t*.006)),ctx.currentTime,.12)}
 // Terrain audio is sampled from the original art, never from postprocessed screen pixels.
 function terrain(){
  if(scene==='library'||scene==='library2')return 'wood';
  if(scene!=='campus')return 'tile';
  try{
   const winter=campusFrame?.winter,im=winter?scenes.campus.winter:scenes.campus.art;
   if(!im?.width||!im?.height)return 'gravel';
   if(!surfaceCanvas){surfaceCanvas=document.createElement('canvas');surfaceCanvas.width=3;surfaceCanvas.height=3}
   const sc=surfaceCanvas.getContext('2d',{willReadFrequently:true}),sx=im.width/W,sy=im.height/H;
   sc.clearRect(0,0,3,3);sc.drawImage(im,clamp(player.x*sx-2,0,im.width-5),clamp(player.y*sy-2,0,im.height-5),5,5,0,0,3,3);
   const d=sc.getImageData(0,0,3,3).data;let green=0,snow=0,wood=0;
   for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(g>r*1.09&&g>b*1.16)green++;if(winter&&r>140&&g>150&&b>160&&b>=r*.94)snow++;if(r>g*1.18&&g>b*1.18&&r<205)wood++}
   if(snow>=5)return 'snow';if(green>=4)return 'grass';
   // The bridge is near the pond neck; require timber color to avoid treating stone as wood.
   if(wood>=5&&player.x>1080&&player.x<1265&&player.y>690&&player.y<825)return 'wood';
   return 'gravel';
  }catch{return 'gravel'}
 }
 // User-supplied recordings, normalized offline; load only when used.
 const samples={gravel:['gravel',3,.48,'step'],'gravel-run':['gravel-run',3,.43,'step'],snow:['snow',3,.43,'step'],wood:['wood',3,.43,'step'],bird:['bird',1,.26,'wildlife'],cricket:['cricket',1,.24,'wildlife'],splash:['splash',1,.47,'splash'],bubbles:['bubbles',1,.22,'bubbles'],leaves:['leaves',1,.30,'leaves'],scanner:['scanner',1,.40,'scanner'],box:['box',1,.40,'box'],tape:['tape',1,.36,'tape'],keyboard:['keyboard',3,.28,'keyboard'],elevator:['elevator',1,.40,'lift'],'elevator-ride':['elevator-ride',1,.31,'lift']};
 const samplePool=new Map(),sampleActive=new Map(),sampleIndex=new Map(),sampleFailures=new Set(),natureGroups=new Set(['wildlife','splash','bubbles','leaves']);
 function stopSample(group){const a=sampleActive.get(group);if(!a)return;sampleActive.delete(group);a.token++;a.g.gain.value=0;a.m.pause();try{a.m.currentTime=0}catch{}}
 function stopSamples(){for(const group of [...sampleActive.keys()])stopSample(group)}
 function sampleShot(kind,volume=1,pan=0){
  if(!ctx||ctx.state!=='running'||!enabled||!ready||!soundOn||hidden||document.hidden||pauseDialog.open)return;
  const key=kind==='gravel'&&sprinting()?'gravel-run':kind,spec=samples[key];if(!spec)return naturalShot(kind,volume,pan);
  const [name,count,gain,group]=spec,variant=(sampleIndex.get(key)||0)%count,id='foley-'+name+(count>1?'-'+(variant+1):'');
  sampleIndex.set(key,variant+1);if(sampleFailures.has(id))return naturalShot(kind,volume,pan);
  if(sampleActive.has(group)&&natureGroups.has(group))return;
  stopSample(group);let a=samplePool.get(id);
  if(!a){try{const m=new Audio(base+id+'.mp3'),g=ctx.createGain(),source=ctx.createMediaElementSource(m),panner=ctx.createStereoPanner?.();m.preload='none';g.gain.value=0;source.connect(g);if(panner){g.connect(panner);panner.connect(master)}else g.connect(master);a={m,g,source,panner,token:0,id};samplePool.set(id,a);
   m.addEventListener('ended',()=>{if(sampleActive.get(a.group)===a)stopSample(a.group)});
   m.addEventListener('error',()=>{sampleFailures.add(id);if(sampleActive.get(a.group)===a){stopSample(a.group);if(!hidden&&soundOn&&!document.hidden&&!pauseDialog.open&&scene===a.scene)naturalShot(a.kind,a.volume,a.pan)}});
  }catch{return naturalShot(kind,volume,pan)}}
  a.group=group;a.kind=kind;a.scene=scene;a.volume=volume;a.pan=pan;a.target=gain*volume;const token=++a.token;sampleActive.set(group,a);
  if(a.panner)a.panner.pan.value=clamp(pan,-1,1);a.g.gain.value=a.target;try{a.m.currentTime=0}catch{}
  Promise.resolve(a.m.play()).catch(()=>{if(a.token===token&&sampleActive.get(group)===a){stopSample(group);if(!hidden&&soundOn&&!document.hidden&&!pauseDialog.open&&scene===a.scene)naturalShot(kind,volume,pan)}}).finally(()=>{if(a.token===token&&(!soundOn||hidden||document.hidden||pauseDialog.open))stopSample(group)});
 }
 const foleyTimes=new Map();
 function foley(kind,volume=1,pan=0){
  if(!ctx||ctx.state!=='running'||!enabled||!ready||!soundOn||hidden||document.hidden||pauseDialog.open)return false;
  if(dlg.open&&dlg.classList.contains('piano-mode'))return false;
  if(active&&active.priority>=6)return false;
  const now=performance.now(),cooldown=kind==='keyboard'?70:kind==='step'?85:120;
  if(now-(foleyTimes.get(kind)??-Infinity)<cooldown)return false;foleyTimes.set(kind,now);
  sampleShot(kind,volume,pan);return true;
 }
 function tone(kind,volume,pan){
  const notes={bird:[[1760,2450,.085],[2260,1720,.12]],cricket:[[3950,4100,.045],[4100,3950,.045],[4000,4050,.045]],scanner:[[1040,1300,.075]],elevator:[[660,660,.18],[880,880,.24]]};
  if(!notes[kind])return false;
  try{let offset=0;for(const [from,to,duration] of notes[kind]){
   const source=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+offset;
   source.type='sine';source.frequency.setValueAtTime(from,at);source.frequency.exponentialRampToValueAtTime(to,at+duration);
   gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime((kind==='cricket'?.021:kind==='bird'?.035:.075)*volume,at+.009);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
   source.connect(gain);const panner=ctx.createStereoPanner?.();if(panner){panner.pan.value=clamp(pan,-1,1);gain.connect(panner);panner.connect(master)}else gain.connect(master);
   const shot={source,gain};naturalShots.add(shot);source.onended=()=>{naturalShots.delete(shot);source.disconnect();gain.disconnect();panner?.disconnect()};source.start(at);source.stop(at+duration);offset+=duration+.038;
  }return true}catch{return false}
 }
 function naturalShot(kind,volume=1,pan=0){if(!ctx||ctx.state!=='running'||!enabled||!ready||!soundOn||hidden||document.hidden)return;try{if(tone(kind,volume,pan))return;const specs={grass:[.15,1900,620,.13],gravel:[.115,3000,810,.16],snow:[.18,1250,370,.13],wood:[.10,380,125,.18],page:[.26,2600,780,.11],book:[.13,510,140,.15],box:[.16,650,160,.14],tape:[.24,2200,600,.11],keyboard:[.045,1900,650,.07],bubbles:[.17,1500,650,.045],splash:[.39,2200,520,.15],door:[.24,490,150,.10],ui:[.075,1700,850,.045],leaves:[.30,1900,510,.075]};if(!specs[kind])return;const [duration,from,to,level]=specs[kind];const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),at=ctx.currentTime;source.buffer=noiseBuffer();filter.type='bandpass';filter.Q.value=kind==='door'?1.1:.75;filter.frequency.setValueAtTime(from,at);filter.frequency.exponentialRampToValueAtTime(to,at+duration);gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(level*volume,at+.013);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);source.connect(filter);filter.connect(gain);const panner=ctx.createStereoPanner?.();if(panner){panner.pan.value=clamp(pan,-1,1);gain.connect(panner);panner.connect(master)}else gain.connect(master);const shot={source,filter,gain};naturalShots.add(shot);source.onended=()=>{naturalShots.delete(shot);source.disconnect();filter.disconnect();gain.disconnect();panner?.disconnect()};source.start(at,Math.random()*1.5);source.stop(at+duration)}catch(e){console.warn('PACO: efecto ambiental',kind,e)}}
 function init(){if(ctx)return true;try{const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();master=ctx.createGain();limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=5;master.connect(limiter);limiter.connect(ctx.destination);return true}catch{return false}}
 function make(id,loop=false){const m=new Audio(base+id+'.mp3');m.preload='none';m.loop=loop;const g=ctx.createGain();g.gain.value=0;const source=ctx.createMediaElementSource(m);source.connect(g);g.connect(master);const a={m,g,source,id,value:0,pending:false,failed:false};m.addEventListener('error',()=>{a.failed=true});return a}
 function play(a){if(a.failed||a.pending||!a.m.paused||!enabled)return;a.pending=true;Promise.resolve(a.m.play()).catch(()=>{if(active===a)stopEffect()}).finally(()=>{a.pending=false;if(hidden||!soundOn||document.hidden||a.stopped)a.m.pause()})}
 function fade(a,target,dt){a.value+=clamp(target-a.value,-dt*1.7,dt*1.7);a.g.gain.value=clamp(a.value);if(target>0)play(a);else if(a.value<=.001)a.m.pause()}
 function loop(id,target,dt){let a=loops.get(id);if(!a&&target>0){a=make(id,true);loops.set(id,a)}if(a)fade(a,target,dt)}
 // Keep the original four recordings on the same media path as music.
 // Preload on the first gesture so short sentences do not wait for a request.
 const voices=new Map();
 function warmVoices(){
  if(voices.size)return;
  for(const id of ['greet','talk-1','talk-2','talk-3']){
   const a=make(id);
   a.m.preload='auto';a.m.load();voices.set(id,a);
   const finish=()=>{if(active===a)stopEffect()};
   a.m.addEventListener('ended',finish);a.m.addEventListener('error',finish);
  }
 }
 function stopEffect(){
  if(!active)return;
  const a=active;active=null;a.stopped=true;a.m.pause();
  if(voices.get(a.id)===a){a.g.gain.value=0;return}
  a.source.disconnect();a.g.disconnect();
 }
 function stopAll(){stopSamples();for(const a of loops.values()){a.value=0;a.g.gain.value=0;a.m.pause()}if(natural){for(const a of Object.values(natural)){a.gain.gain.cancelScheduledValues(ctx.currentTime);a.gain.gain.value=0}}for(const shot of naturalShots){try{shot.source.stop()}catch{}}wasChanging=false;stopEffect()}
 function emit(kind){
  if(!effects[kind]||!enabled||!ready||!soundOn||hidden||document.hidden||pauseDialog.open)return false;
  const [priority,volume,delay]=effects[kind],now=performance.now()/1000;
  if((cool.get(kind)??-Infinity)+delay>now||active&&active.priority>=priority)return false;
  stopEffect();
  let id=kind;
  if(kind==='step')id='step-tile-'+(step++%2+1);
  if(kind==='talk')id='talk-'+(talk++%3+1);
  const pooled=voices.get(id);
  const a=pooled&&!pooled.failed&&!pooled.pending?pooled:make(id);
  a.stopped=false;a.priority=priority;a.kind=kind;active=a;cool.set(kind,now);
  a.g.gain.value=volume;
  if(a===pooled)a.m.currentTime=0;
  else{
   if(kind==='step')a.m.playbackRate=sprinting()?1.18:1.04;
   const finish=()=>{if(active===a)stopEffect()};
   a.m.addEventListener('ended',finish);a.m.addEventListener('error',finish);
  }
  play(a);
  return true;
 }
 function unlock(e){if(!e.isTrusted||!soundOn||!init())return;enabled=true;ctx.resume().catch(()=>{});warmVoices();if(e.type==='click'&&e.target?.closest?.('button:not(#sound)')&&performance.now()-lastUi>120){lastUi=performance.now();naturalShot('ui',.65)}}
 function frame(t){requestAnimationFrame(frame);const dt=clamp((t-(last||t))/1000,0,.1);last=t;if(!enabled||!ready)return;if(hidden||document.hidden||!soundOn){stopAll();oldPos=null;oldPage='';return}const paused=pauseDialog.open,changing=!!transition,piano=dlg.open&&dlg.classList.contains('piano-mode'),voice=dlg.open&&dlg.classList.contains('voiced'),dialog=dlg.open,npc=dialog&&npcConversation,theme=themes[scene];
 if(paused){stopAll();oldPos=null;oldPage='';return}if(piano||voice){stopSamples();if(active&&active.kind!=='mission')stopEffect()}if(active&&active.kind==='talk'&&(!npc||voice||oldPage!==npc.n.id+':'+npc.index+':'+npc.started))stopEffect();if(changing&&active&&active.priority<5)stopEffect();
 if(scene!==oldScene){if(active?.kind==='greet')stopEffect();for(const group of [...sampleActive.keys()])if(group!=='lift'||!transition?.officeRide)stopSample(group);oldScene=scene;oldPos=null;walk=0;near.clear();oldPage='';lastCat=t;nextAccent=t+1800;accent=0;lastStep=0}
 const distance=scene==='campus'?pondDistance(player.x,player.y):Infinity;
 const proximity=clamp((175-distance)/135);
 const nearPond=proximity>.05;
 const speaking=active?.kind==='talk'||active?.kind==='greet';
 const duck=piano?0:speaking?.085:active?.kind==='mission'?.055:voice?.075:dialog?.105:active?.priority>=5?.14:scene==='campus'?.33-.025*proximity:.33;
 for(const id of new Set([...loops.keys(),...(theme?[theme]:[])])){if(id==='wind'||id==='water')continue;loop(id,id===theme&&(!changing||transition.libraryFloor)?duck:0,dt)}
 const ambient=scene==='campus'&&!changing&&!piano?(speaking?.18:dialog?.32:active?.priority>=5?.35:1):0;
 for(const [group,a] of sampleActive){if(active?.priority>=6||natureGroups.has(group)&&(!ambient||((group==='splash'||group==='bubbles')&&!nearPond)))stopSample(group);else a.g.gain.value=a.target*(natureGroups.has(group)?ambient:1)}
 // Prefer the field recordings. Synthesize only a missing track, never
 // another copy of wind and water on top of a healthy recording.
 loop('wind',.30*ambient*(1-.65*proximity),dt);
 loop('water',.40*ambient*proximity,dt);
 natureMix(loops.get('wind')?.failed ? .16*ambient:0,
           loops.get('water')?.failed ? .22*ambient*proximity:0,t);
 if(changing&&!wasChanging&&!dialog&&!transition.libraryFloor){if(transition?.officeRide&&transition?.lift)sampleShot('elevator-ride',.8);else naturalShot('door',.85)}wasChanging=changing;
 // The pond and wildlife share one accent slot. Wait until the previous
 // recording actually ends, including on slow connections, then leave a gap.
 if(ambient&&!dialog&&!speaking&&t>=nextAccent){
  const busy=[...sampleActive.keys()].some(group=>natureGroups.has(group));
  if(busy)nextAccent=t+2200;
  else{
   const night=(campusFrame?.sky||CampusWeather.period(new Date()))==='night';
   const wildlife=night?'cricket':'bird';
   const kind=proximity>.35?['splash',wildlife,'bubbles','leaves'][accent%4]
                            :accent%2?'leaves':wildlife;
   const water=kind==='splash'||kind==='bubbles';
   sampleShot(kind,water ? .55+.32*proximity : night ? .52 : .7,
              water?clamp((1150-player.x)/250,-.65,.65):Math.random()-.5);
   accent++;nextAccent=t+6000+Math.random()*2800;
  }
 }
 if(!changing&&!dialog&&!piano){if(oldPos&&player.moving){const d=Math.hypot(player.x-oldPos.x,player.y-oldPos.y);if(d<40)walk+=d;if(walk>=(sprinting()?23:18)){walk=0;if(t-lastStep>=(sprinting()?100:150)){lastStep=t;stepSurface=terrain();if(stepSurface==='tile')emit('step');else if(!active||active.priority<3)foley(stepSurface,sprinting()?1:.78,Math.random()*.18-.09)}}}else walk=0;
  const actors=sceneNPCs();for(const n of actors){const d=Math.hypot(player.x-n.x,player.y-n.y);if(n.item==='cat'){if(d<100&&t-lastCat>7000&&emit('cat'))lastCat=t;continue}if(n.item)continue;if(d>158)near.delete(n.id);if(d<119&&!near.has(n.id)&&emit('greet'))near.add(n.id)}
  if(miloFollower&&t-lastCat>11000&&emit('cat'))lastCat=t;
 }
 if(dialog||changing){oldPos=null;walk=0}else oldPos={x:player.x,y:player.y};
 if(npc&&!piano&&!voice){
  const key=npc.n.id+':'+npc.index+':'+npc.started;
  // One full utterance even for short lines or reduced motion. Further
  // clips follow the text, and explicit skips still silence immediately.
  if(key!==oldPage){
   if(emit('talk'))oldPage=key;
  }else if(npc.typing&&!active)emit('talk');
 }else if(!npc)oldPage='';
 }
 document.addEventListener('keydown',e=>{if(e.isTrusted&&scene.startsWith('office')&&e.target?.matches?.('textarea,input:not([type=range]):not([type=checkbox]):not([type=radio])')&&e.key.length===1&&!e.ctrlKey&&!e.metaKey)foley('keyboard',.7)},true);
 for(const type of ['pointerdown','keydown','click'])document.addEventListener(type,unlock,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});window.addEventListener('pagehide',()=>{hidden=true;stopAll()});window.addEventListener('pageshow',()=>{hidden=false});requestAnimationFrame(frame);
 return {emit,foley,terrain,stopTalk:()=>{if(active?.kind==='talk')stopEffect()},diagnostics:()=>({voice:voices.has(active?.id)?active.id:null,state:ctx?.state,enabled,scene,pondDistance:scene==='campus'?pondDistance(player.x,player.y):null,tracks:[...loops.values()].map(a=>({id:a.id,paused:a.m.paused,gain:a.g.gain.value,failed:a.failed,error:a.m.error?.code??null})),nature:!!natural,surface:stepSurface,recordings:[...sampleActive.values()].map(a=>({id:a.id,gain:a.g.gain.value,paused:a.m.paused})),recordingFailures:[...sampleFailures]})};
})();
