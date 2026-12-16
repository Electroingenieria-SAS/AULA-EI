/* PACO audio mixer: scene music, positional ambience, and priority SFX. */
const PacoSound=(()=>{
 const base='./assets/audio/',themes={campus:'campus-theme',library:'library-theme',library2:'library-theme',workshop:'workshop-theme',warehouse:'workshop-theme',office1:'office-theme',office2:'office-theme',office3:'office-theme',hub:'hub-theme'};
 const effects={step:[1,.36,.21],greet:[2,.32,5],cat:[3,.42,6],talk:[4,.28,.45],impact:[5,.58,.35],collect:[6,.58,.45],mission:[7,.68,2.8]};
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const shore=[[939,812],[955,765],[1019,746],[1102,704],[1180,673],[1238,628],[1280,611],[1357,614],[1368,706],[1329,725],[1274,749],[1234,767],[1220,787],[1227,806],[1231,841],[1207,870],[1153,889],[1103,881],[1031,869],[984,855]];
 function pondDistance(x,y){return shore.reduce((min,[a,b],i)=>{const [u,v]=shore[(i+1)%shore.length],dx=u-a,dy=v-b,k=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy));return Math.min(min,Math.hypot(x-a-k*dx,y-b-k*dy))},Infinity)}
 const loops=new Map(),cool=new Map(),near=new Set();let ctx,master,limiter,enabled=false,hidden=false,active=null,last=0,oldScene='',oldPos=null,walk=0,step=0,talk=0,oldPage='',lastCat=0;
 let natural=null,noise=null,lastSplash=0,nextSplash=0,wasChanging=false,lastUi=0;const naturalShots=new Set();
 function noiseBuffer(){if(noise)return noise;const length=Math.floor(ctx.sampleRate*3);noise=ctx.createBuffer(1,length,ctx.sampleRate);const data=noise.getChannelData(0);let pink=0;for(let i=0;i<length;i++){const white=Math.random()*2-1;pink=.93*pink+.07*white;data[i]=white*.54+pink*.46}return noise}
 function naturalLoop(type,hz,q){const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=noiseBuffer();source.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=q;gain.gain.value=0;source.connect(filter);filter.connect(gain);gain.connect(master);source.start();return {source,filter,gain}}
 function ensureNature(){if(natural)return true;try{natural={wind:naturalLoop('lowpass',490,.65),water:naturalLoop('bandpass',1550,.62)};return true}catch(e){console.warn('PACO: capa ambiental no disponible',e);return false}}
 function natureMix(wind,water,t){if(!natural&&wind<=0&&water<=0)return;if(!ensureNature())return;const gust=.76+.24*Math.sin(t*.00081)+.12*Math.sin(t*.00193);natural.wind.filter.frequency.setTargetAtTime(430+220*gust,ctx.currentTime,.25);natural.wind.gain.gain.setTargetAtTime(wind*gust,ctx.currentTime,.12);natural.water.gain.gain.setTargetAtTime(water*(.93+.07*Math.sin(t*.006)),ctx.currentTime,.12)}
 function naturalShot(kind,volume=1){if(!ctx||ctx.state!=='running'||!enabled||!ready||!soundOn||hidden||document.hidden)return;try{const specs={splash:[.39,2200,520,.15],door:[.24,490,150,.10],ui:[.075,1700,850,.045],leaves:[.30,1900,510,.075]};const [duration,from,to,level]=specs[kind];const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),at=ctx.currentTime;source.buffer=noiseBuffer();filter.type='bandpass';filter.Q.value=kind==='door'?1.1:.75;filter.frequency.setValueAtTime(from,at);filter.frequency.exponentialRampToValueAtTime(to,at+duration);gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(level*volume,at+.013);gain.gain.exponentialRampToValueAtTime(.0001,at+duration);source.connect(filter);filter.connect(gain);gain.connect(master);const shot={source,filter,gain};naturalShots.add(shot);source.onended=()=>{naturalShots.delete(shot);source.disconnect();filter.disconnect();gain.disconnect()};source.start(at,Math.random()*1.5);source.stop(at+duration)}catch(e){console.warn('PACO: efecto ambiental',kind,e)}}
 function init(){if(ctx)return true;try{const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();master=ctx.createGain();limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=5;master.connect(limiter);limiter.connect(ctx.destination);return true}catch{return false}}
 function make(id,loop=false){const m=new Audio(base+id+'.mp3');m.preload='none';m.loop=loop;const g=ctx.createGain();g.gain.value=0;const source=ctx.createMediaElementSource(m);source.connect(g);g.connect(master);const a={m,g,source,id,value:0,pending:false,failed:false};m.addEventListener('error',()=>{a.failed=true});return a}
 function play(a){if(a.failed||a.pending||!a.m.paused||!enabled)return;a.pending=true;Promise.resolve(a.m.play()).catch(()=>{if(active===a)stopEffect()}).finally(()=>{a.pending=false;if(hidden||!soundOn||document.hidden||a.stopped)a.m.pause()})}
 function fade(a,target,dt){a.value+=clamp(target-a.value,-dt*1.7,dt*1.7);a.g.gain.value=clamp(a.value);if(target>0)play(a);else if(a.value<=.001)a.m.pause()}
 function loop(id,target,dt){let a=loops.get(id);if(!a&&target>0){a=make(id,true);loops.set(id,a)}if(a)fade(a,target,dt)}
 function stopEffect(){if(!active)return;const a=active;active=null;a.stopped=true;a.m.pause();a.source.disconnect();a.g.disconnect()}
 function stopAll(){for(const a of loops.values()){a.value=0;a.g.gain.value=0;a.m.pause()}if(natural){for(const a of Object.values(natural)){a.gain.gain.cancelScheduledValues(ctx.currentTime);a.gain.gain.value=0}}for(const shot of naturalShots){try{shot.source.stop()}catch{}}wasChanging=false;stopEffect()}
 function emit(kind){if(!effects[kind]||!enabled||!ready||!soundOn||hidden||document.hidden||pauseDialog.open)return false;const [priority,volume,delay]=effects[kind],now=performance.now()/1000;if((cool.get(kind)??-Infinity)+delay>now)return false;if(active&&active.priority>=priority)return false;stopEffect();let id=kind;if(kind==='step')id='step-tile-'+(step++%2+1);if(kind==='talk')id='talk-'+(talk++%3+1);const a=make(id);if(kind==='step')a.m.playbackRate=sprinting()?1.18:1.04;a.priority=priority;a.kind=kind;active=a;cool.set(kind,now);a.g.gain.value=volume;a.m.addEventListener('ended',()=>{if(active===a)stopEffect()});a.m.addEventListener('error',()=>{if(active===a)stopEffect()});play(a);return true}
 function unlock(e){if(!e.isTrusted||!soundOn||!init())return;enabled=true;ctx.resume().catch(()=>{});if(e.type==='click'&&e.target?.closest?.('button:not(#sound)')&&performance.now()-lastUi>120){lastUi=performance.now();naturalShot('ui',.65)}}
 function frame(t){requestAnimationFrame(frame);const dt=clamp((t-(last||t))/1000,0,.1);last=t;if(!enabled||!ready)return;if(hidden||document.hidden||!soundOn){stopAll();oldPos=null;oldPage='';return}const paused=pauseDialog.open,changing=!!transition,piano=dlg.open&&dlg.classList.contains('piano-mode'),voice=dlg.open&&dlg.classList.contains('voiced'),dialog=dlg.open,npc=dialog&&npcConversation,theme=themes[scene];
 if(paused){stopAll();oldPos=null;oldPage='';return}if(piano||voice){if(active&&active.kind!=='mission')stopEffect()}if(active&&active.kind==='talk'&&(!npc||voice||!npc.typing||oldPage!==npc.n.id+':'+npc.index+':'+npc.started))stopEffect();if(changing&&active&&active.priority<5)stopEffect();
 if(scene!==oldScene){oldScene=scene;oldPos=null;walk=0;near.clear();oldPage='';lastCat=t}
 const distance=scene==='campus'?pondDistance(player.x,player.y):Infinity;
 const proximity=clamp((300-distance)/200);
 const nearPond=proximity>.05;
 const duck=piano?0:active?.kind==='mission'?.055:voice?.075:dialog?.105:active?.priority>=5?.14:scene==='campus'?.33-.025*proximity:.33;
 for(const id of new Set([...loops.keys(),...(theme?[theme]:[])])){if(id==='wind'||id==='water')continue;loop(id,id===theme&&!changing?duck:0,dt)}
 const ambient=scene==='campus'&&!changing&&!piano?(dialog?.32:active?.priority>=5?.35:1):0;
 // Preserve the original field recordings and provide an independent Web Audio
 // bed, so proximity sound remains audible even if a recording is too quiet.
 loop('wind',.32*ambient,dt);loop('water',.46*ambient*proximity,dt);
 natureMix(.16*ambient,.22*ambient*proximity,t);
 if(changing&&!wasChanging&&!dialog)naturalShot('door',.85);wasChanging=changing;
 if(!dialog&&!changing&&ambient>0&&nearPond&&proximity>.25&&t>=nextSplash){lastSplash=t;nextSplash=t+2800+Math.random()*4600;naturalShot('splash',.5+.5*proximity)}
 if(scene==='campus'&&!dialog&&!changing&&ambient>0&&t>=nextSplash+1200&&t-lastSplash>7000){lastSplash=t;naturalShot('leaves',.45)}
 if(!changing&&!dialog&&!piano){if(oldPos&&player.moving){const d=Math.hypot(player.x-oldPos.x,player.y-oldPos.y);if(d<40)walk+=d;if(walk>=(sprinting()?23:18)){walk=0;emit('step')}}else walk=0;
  const actors=sceneNPCs();for(const n of actors){const d=Math.hypot(player.x-n.x,player.y-n.y);if(n.item==='cat'){if(d<100&&t-lastCat>7000&&emit('cat'))lastCat=t;continue}if(n.item)continue;if(d>158)near.delete(n.id);if(d<119&&!near.has(n.id)&&emit('greet'))near.add(n.id)}
  if(miloFollower&&t-lastCat>11000&&emit('cat'))lastCat=t;
 }
 if(dialog||changing){oldPos=null;walk=0}else oldPos={x:player.x,y:player.y};
 if(npc&&!piano&&!voice&&npc.typing){const key=npc.n.id+':'+npc.index+':'+npc.started;if(key!==oldPage){oldPage=key;emit('talk')}else if(!active)emit('talk')}else if(!npc)oldPage='';
 }
 for(const type of ['pointerdown','keydown','click'])document.addEventListener(type,unlock,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});window.addEventListener('pagehide',()=>{hidden=true;stopAll()});window.addEventListener('pageshow',()=>{hidden=false});requestAnimationFrame(frame);
 return {emit,stopTalk:()=>{if(active?.kind==='talk')stopEffect()},diagnostics:()=>({state:ctx?.state,enabled,scene,pondDistance:scene==='campus'?pondDistance(player.x,player.y):null,tracks:[...loops.values()].map(a=>({id:a.id,paused:a.m.paused,gain:a.g.gain.value,failed:a.failed,error:a.m.error?.code??null})),nature:!!natural})};
})();
