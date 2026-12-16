/* PACO audio mixer: scene music, positional ambience, and priority SFX. */
const PacoSound=(()=>{
 const base='./assets/audio/',themes={campus:'campus-theme',library:'library-theme',library2:'library-theme',workshop:'workshop-theme',warehouse:'workshop-theme',office1:'office-theme',office2:'office-theme',office3:'office-theme',hub:'hub-theme'};
 const effects={step:[1,.36,.21],greet:[2,.32,5],cat:[3,.42,6],talk:[4,.28,.45],impact:[5,.58,.35],collect:[6,.58,.45],mission:[7,.68,2.8]};
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const loops=new Map(),cool=new Map(),near=new Set();let ctx,master,limiter,enabled=false,hidden=false,active=null,last=0,oldScene='',oldPos=null,walk=0,step=0,talk=0,oldPage='',lastCat=0;
 function init(){if(ctx)return true;try{const AC=window.AudioContext||window.webkitAudioContext;ctx=new AC();master=ctx.createGain();limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=5;master.connect(limiter);limiter.connect(ctx.destination);return true}catch{return false}}
 function make(id,loop=false){const m=new Audio(base+id+'.mp3');m.preload='none';m.loop=loop;const g=ctx.createGain();g.gain.value=0;const source=ctx.createMediaElementSource(m);source.connect(g);g.connect(master);const a={m,g,source,id,value:0,pending:false,failed:false};m.addEventListener('error',()=>{a.failed=true});return a}
 function play(a){if(a.failed||a.pending||!a.m.paused||!enabled)return;a.pending=true;Promise.resolve(a.m.play()).catch(()=>{if(active===a)stopEffect()}).finally(()=>{a.pending=false;if(hidden||!soundOn||document.hidden||a.stopped)a.m.pause()})}
 function fade(a,target,dt){a.value+=clamp(target-a.value,-dt*1.7,dt*1.7);a.g.gain.value=clamp(a.value);if(target>0)play(a);else if(a.value<=.001)a.m.pause()}
 function loop(id,target,dt){let a=loops.get(id);if(!a&&target>0){a=make(id,true);loops.set(id,a)}if(a)fade(a,target,dt)}
 function stopEffect(){if(!active)return;const a=active;active=null;a.stopped=true;a.m.pause();a.source.disconnect();a.g.disconnect()}
 function stopAll(){for(const a of loops.values()){a.value=0;a.g.gain.value=0;a.m.pause()}stopEffect()}
 function emit(kind){if(!effects[kind]||!enabled||!ready||!soundOn||hidden||document.hidden||pauseDialog.open)return false;const [priority,volume,delay]=effects[kind],now=performance.now()/1000;if((cool.get(kind)??-Infinity)+delay>now)return false;if(active&&active.priority>=priority)return false;stopEffect();let id=kind;if(kind==='step')id='step-tile-'+(step++%2+1);if(kind==='talk')id='talk-'+(talk++%3+1);const a=make(id);if(kind==='step')a.m.playbackRate=sprinting()?1.18:1.04;a.priority=priority;a.kind=kind;active=a;cool.set(kind,now);a.g.gain.value=volume;a.m.addEventListener('ended',()=>{if(active===a)stopEffect()});a.m.addEventListener('error',()=>{if(active===a)stopEffect()});play(a);return true}
 function unlock(e){if(!e.isTrusted||!soundOn||!init())return;enabled=true;ctx.resume().catch(()=>{});}
 function frame(t){requestAnimationFrame(frame);const dt=clamp((t-(last||t))/1000,0,.1);last=t;if(!enabled||!ready)return;if(hidden||document.hidden||!soundOn){stopAll();oldPos=null;oldPage='';return}const paused=pauseDialog.open,changing=!!transition,piano=dlg.open&&dlg.classList.contains('piano-mode'),voice=dlg.open&&dlg.classList.contains('voiced'),dialog=dlg.open,npc=dialog&&npcConversation,theme=themes[scene];
 if(paused){stopAll();oldPos=null;oldPage='';return}if(piano||voice){if(active&&active.kind!=='mission')stopEffect()}if(active&&active.kind==='talk'&&(!npc||voice||!npc.typing||oldPage!==npc.n.id+':'+npc.index+':'+npc.started))stopEffect();if(changing&&active&&active.priority<5)stopEffect();
 if(scene!==oldScene){oldScene=scene;oldPos=null;walk=0;near.clear();oldPage='';lastCat=t}
 const duck=piano?0:active?.kind==='mission'?.055:voice?.075:dialog?.105:active?.priority>=5?.14:.33;
 for(const id of new Set([...loops.keys(),...(theme?[theme]:[])])){if(id==='wind'||id==='water')continue;loop(id,id===theme&&!changing?duck:0,dt)}
 const ambient=scene==='campus'&&!changing&&!piano?(dialog?.35:active?.priority>=5?.35:1):0;
 // Distance to the pond's actual perimeter, including bridge and waterfall.
 const shore=[[939,812],[955,765],[1019,746],[1102,704],[1180,673],[1238,628],[1280,611],[1357,614],[1368,706],[1329,725],[1274,749],[1234,767],[1220,787],[1227,806],[1231,841],[1207,870],[1153,889],[1103,881],[1031,869],[984,855]];
 const distance=shore.reduce((min,[x,y],i)=>{const [u,v]=shore[(i+1)%shore.length],dx=u-x,dy=v-y,k=clamp(((player.x-x)*dx+(player.y-y)*dy)/(dx*dx+dy*dy));return Math.min(min,Math.hypot(player.x-x-k*dx,player.y-y-k*dy))},Infinity);
 loop('wind',.24*ambient,dt);loop('water',.48*ambient*clamp((235-distance)/200)**1.35,dt);
 if(!changing&&!dialog&&!piano){if(oldPos&&player.moving){const d=Math.hypot(player.x-oldPos.x,player.y-oldPos.y);if(d<40)walk+=d;if(walk>=(sprinting()?23:18)){walk=0;emit('step')}}else walk=0;
  const actors=sceneNPCs();for(const n of actors){const d=Math.hypot(player.x-n.x,player.y-n.y);if(n.item==='cat'){if(d<100&&t-lastCat>7000&&emit('cat'))lastCat=t;continue}if(n.item)continue;if(d>158)near.delete(n.id);if(d<119&&!near.has(n.id)&&emit('greet'))near.add(n.id)}
  if(miloFollower&&t-lastCat>11000&&emit('cat'))lastCat=t;
 }
 if(dialog||changing){oldPos=null;walk=0}else oldPos={x:player.x,y:player.y};
 if(npc&&!piano&&!voice&&npc.typing){const key=npc.n.id+':'+npc.index+':'+npc.started;if(key!==oldPage){oldPage=key;emit('talk')}else if(!active)emit('talk')}else if(!npc)oldPage='';
 }
 for(const type of ['pointerdown','keydown','click'])document.addEventListener(type,unlock,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll()});window.addEventListener('pagehide',()=>{hidden=true;stopAll()});window.addEventListener('pageshow',()=>{hidden=false});requestAnimationFrame(frame);
 return {emit,stopTalk:()=>{if(active?.kind==='talk')stopEffect()}};
})();
