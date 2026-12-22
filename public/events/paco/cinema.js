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
  stopMovie();stopFilm();dlg.classList.remove('paco-film-mode');dlg.querySelectorAll('.paco-film-frame,.paco-dialog-location').forEach(n=>n.remove());
 }
 function context(){
  dlg.querySelectorAll('.paco-dialog-location').forEach(n=>n.remove());
  const p=scenesInfo[scene];if(!p)return;
  const n=el('div','paco-dialog-location',p[0]+' / '+map.name);document.getElementById('missionTitle').before(n);
 }
 // A film is a separate, read-only viewport on the prepared world. It never
 // teleports the player, advances a mission, or mutates the weather engine.
 let screening=null;
 const defaults={
  campus:{wide:[704,580],actor:'guide',label:'Campus EI'},
  library:{wide:[715,450],actor:'librarian',label:'Biblioteca'},
  library2:{wide:[700,460],label:'Archivo'},
  workshop:{wide:[680,460],actor:'supervisor',label:'Taller logístico'},
  warehouse:{wide:[695,560],actor:'warehouse',label:'Inventario'},
  office1:{wide:[665,410],actor:'receptionist',label:'Ventas'},
  office2:{wide:[690,400],actor:'olga',label:'Gestión y procesos'},
  office3:{wide:[680,400],actor:'executive',label:'Dirección'},
  hub:{wide:[705,500],actor:'coordinator',label:'Centro de Misiones'}
 };
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const smooth=t=>t*t*(3-2*t);
 function stopFilm(){if(screening){cancelAnimationFrame(screening.raf);screening=null}}
 function setPaused(paused){if(screening){screening.paused=paused;screening.last=null;screening.figure.dataset.paused=String(paused)}}
 function shotGeometry(width,height,center,zoom,t,drift){
  const ratio=width/height,base=Math.min(W,H*ratio),sw=base/zoom,sh=sw/ratio;
  const sx=clamp(center[0]+drift[0]*t-sw/2,0,W-sw),sy=clamp(center[1]+drift[1]*t-sh/2,0,H-sh);
  return [sx,sy,sw,sh];
 }
 function frame(key,src,index,total,options={}){
  stopFilm();
  key=key==='office'?'office1':key;
  const info=scenesInfo[key]||scenesInfo.campus,def=defaults[key]||defaults.campus;
  const figure=el('figure','paco-film-frame'),im=el('img','story-film');im.src=src;im.alt=info[1];im.decoding='async';
  const screen=el('canvas','paco-film-screen');screen.width=1120;screen.height=630;screen.setAttribute('aria-hidden','true');
  const top=el('div','paco-film-top');top.append(el('span','paco-film-location',def.label),el('span','paco-film-number',String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')));
  const cap=el('figcaption','paco-film-caption');cap.append(el('small','',info[0]),el('strong','',options.label||info[1]));
  const progress=el('div','paco-film-progress');progress.setAttribute('aria-label','Escena '+(index+1)+' de '+total);
  let fill;
  for(let i=0;i<total;i++){const mark=el('span',i<=index?'seen':'');mark.setAttribute('aria-hidden','true');if(i===index){mark.classList.add('current');fill=el('i','');mark.append(fill)}progress.append(mark)}
  figure.append(im,screen,top,cap,progress);
  if(options.award){const prize=el('img','paco-film-award');prize.src='assets/award-'+options.award+'.webp';prize.alt=options.label||'Reconocimiento de misión';figure.append(prize)}dlg.classList.add('paco-film-mode');document.getElementById('missionBody').before(figure);
  const g=screen.getContext('2d'),world=scenes[key],winter=key==='campus'&&(campusSeason.value==='winter'||campusSeason.value==='auto'&&christmasLit());
  const art=winter?world?.winter:world?.art;
  const sky=key==='campus'?(campusSky.value==='auto'?CampusWeather.period(new Date()):campusSky.value):'interior';
  const actor=npcList.find(n=>n.id===(options.actor||def.actor)&&n.scene===key&&!n.unplaced&&CampusPeople.has(n.id)&& (n.id!=='caroler'||carolerUnlocked()));
  const close=options.shot==='portrait'||options.shot==='detail';
  const center=options.focus||(close&&actor?[actor.x,actor.y-42]:def.wide);
  const zoom=options.zoom||(close?2.65:1.05),drift=options.drift||(close?[38,-8]:[75,-32]);
  const sceneMaps={campus:campusMap,library:libraryMap,library2:libraryUpperMap,workshop:tallerMap,warehouse:warehouseMap,hub:hubMap,...officeMaps};
  const regions=pacoDepthRegions(key,sceneMaps[key]||campusMap);
  const actors=npcList.filter(n=>n.scene===key&&!n.item&&!n.unplaced&&(!n.celebration||run.missions[n.celebration].end!==null)&&CampusPeople.has(n.id)&&(n.id!=='caroler'||carolerUnlocked())).map(n=>({...n}));
  const cast=actors.map(n=>({x:n.x,y:n.y,n}));if(key===scene)cast.push({x:player.x,y:player.y,paco:true,dir:player.dir});
  cast.sort((a,b)=>a.y-b.y);
  const duration=clamp(options.duration||Math.max(7400,2300+(options.text||'').length*47),6500,14000);
  const s=screening={figure,raf:0,last:null,elapsed:0,paused:!!options.paused,done:false,painted:0};
  figure.dataset.paused=String(s.paused);
  if(!reducedMotion&&figure.animate)figure.animate([{opacity:.05},{opacity:1}],{duration:560,easing:'ease-out'});
  function paint(t){
   if(!g||!art?.width)return;
   const w=screen.width,h=screen.height,p=reducedMotion?0:smooth(clamp(t/duration,0,1));
   const [sx,sy,sw,sh]=shotGeometry(w,h,center,zoom*(1+p*(close?.12:.18)),p,drift);
   g.setTransform(1,0,0,1,0,0);g.fillStyle='#07101c';g.fillRect(0,0,w,h);
   g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(art,sx/W*art.width,sy/H*art.height,sw/W*art.width,sh/H*art.height,0,0,w,h);
   g.save();g.scale(w/sw,h/sh);g.translate(-sx,-sy);
   for(const a of cast){
    const ah=a.paco?PacoApprovedPlayer.height(sceneMaps[key]?.player?.height):Math.round(PacoApprovedPlayer.height(sceneMaps[key]?.player?.height)*.9);
    if(a.x<sx-80||a.x>sx+sw+80||a.y<sy||a.y-ah>sy+sh)continue;
    g.save();pacoClipActor(g,regions,a.y,{left:a.x-ah*.5,right:a.x+ah*.5,top:a.y-ah-5,bottom:a.y+8},a.x);
    g.fillStyle='#07142066';g.beginPath();g.ellipse(a.x,a.y,ah*.19,ah*.065,0,0,Math.PI*2);g.fill();
    if(a.paco){g.translate(a.x,a.y);PacoApprovedPlayer.draw(g,run.playerVariant,a.dir,'idle',0,t/1000,0,0,ah,{idle:!reducedMotion,time:t/1000})}
    else {const breath=reducedMotion?0:Math.sin(t/530+a.x)*.011;const f=reducedMotion||a.n.id!==actor?.id?0:CampusPeople.speakingFrame(a.n.id,t);CampusPeople.draw(g,a.n,f,ah,{breath,lean:0})}
    g.restore();
   }g.restore();
   const night=sky==='night',dusk=sky==='sunset'||sky==='dusk',dawn=sky==='dawn';
   g.fillStyle=night?'#142a5c66':dusk?'#a54c282b':dawn?'#efc27d25':'#a37a3930';g.fillRect(0,0,w,h);
   const glow=g.createRadialGradient(w*.21,h*.05,0,w*.21,h*.05,w*.73);glow.addColorStop(0,night?'#91b6ff35':'#ffdb9d44');glow.addColorStop(1,'#ffdc9900');g.fillStyle=glow;g.fillRect(0,0,w,h);
   const vignette=g.createRadialGradient(w*.5,h*.45,w*.2,w*.5,h*.45,w*.63);vignette.addColorStop(0,'#08111c00');vignette.addColorStop(1,'#070d20b5');g.fillStyle=vignette;g.fillRect(0,0,w,h);
   // A small, deterministic atmospheric pass; no flashing or screen shake.
   if(!reducedMotion){for(let i=0;i<(winter?25:12);i++){const x=(i*191.71+t*(winter?.013:.004))%w,y=(i*79.41+t*(winter?.022:.006))%h;g.globalAlpha=.12+.24*Math.sin(i+t*.001)**2;g.fillStyle=winter?'#e7f4ff':'#ffe4a2';g.beginPath();g.arc(x,y,i%3===0?2:1,0,Math.PI*2);g.fill()}g.globalAlpha=1}
   
   figure.dataset.rendered='true';
  }
  function loop(now){
   if(screening!==s||!dlg.open||!figure.isConnected){if(screening===s)stopFilm();return}
   if(!s.paused&&!document.hidden&&s.last!==null)s.elapsed=Math.min(duration,s.elapsed+Math.min(now-s.last,120));
   s.last=now;
   if(s.elapsed-s.painted>=33||s.elapsed===duration&&s.painted!==duration){paint(s.elapsed+650);s.painted=s.elapsed}
   fill.style.width=(s.elapsed/duration*100)+'%';
   if(s.elapsed>=duration&&!s.done){s.done=true;if(options.onAdvance){options.onAdvance();return}}
   if(s.done)return;
   if(screening===s)s.raf=requestAnimationFrame(loop);
  }
  paint(650);s.raf=requestAnimationFrame(loop);
 }

 // V79.9 – encoded H.264/AAC cinematic master. Only one media element exists
 // for the whole sequence. Chapter navigation seeks actual video timestamps.
 let movieSession=null;
 function movieActive(){return !!movieSession&&dlg.open}
 function stopMovie(){
  if(!movieSession)return;
  const m=movieSession;movieSession=null;
  // The native decoder and the decorative layer must never block input.
  try{m.events.abort()}catch{}
  clearInterval(m.watchdog);clearTimeout(m.loadTimeout);
  if(m.frameCallback!=null&&m.video.cancelVideoFrameCallback)try{m.video.cancelVideoFrameCallback(m.frameCallback)}catch{}
  try{m.video.pause();m.video.removeAttribute('src');m.video.load()}catch{}
  try{m.figure?.remove()}catch{}
  dlg.classList.remove('paco-movie-mode','paco-feature-mode','paco-film-mode');
 }
 function movie(title,frames,name,end,fallback,options={}){
  if(!frames.length)return end();
  const chapterSeconds=7,total=frames.length,events=new AbortController();
  let index=0,finished=false,requested=null,usingUHD=false,lastFrame=null,lastFrameTime=-1,lastProgress=performance.now(),lastTime=0,wasPlaying=false;
  const on=(element,type,fn)=>element.addEventListener(type,fn,{signal:events.signal});
  function snapshot(source){
   // Capture before end-of-stream: some GPU/media decoders release the final
   // picture on ended. A failed or entirely dark capture is not a blocker.
   try{
    const w=Math.min(960,source.videoWidth),h=Math.round(w*source.videoHeight/source.videoWidth);
    if(!w||!h||source.readyState<2)return null;
    const still=el('canvas','');still.width=w;still.height=h;
    const g=still.getContext('2d');if(!g)return null;
    g.drawImage(source,0,0,w,h);
    const probe=el('canvas','');probe.width=8;probe.height=8;const pg=probe.getContext('2d',{willReadFrequently:true});if(!pg)return null;
    pg.drawImage(still,0,0,8,8);const pixels=pg.getImageData(0,0,8,8).data;
    let bright=0;for(let i=0;i<pixels.length;i+=4)bright+=pixels[i]+pixels[i+1]+pixels[i+2];
    return bright>8*8*3*10?still:null;
   }catch{return null}
  }
  function rememberFrame(){
   if(!options.dissolve||reducedMotion||!Number.isFinite(video.duration)||video.duration-video.currentTime>2.8||video.currentTime-lastFrameTime<.20)return;
   const f=snapshot(video);if(f){lastFrame=f;lastFrameTime=video.currentTime}
  }
  function finish(){
   if(finished)return;finished=true;
   let still=null;
   try{if(options.dissolve&&!reducedMotion)still=lastFrame||snapshot(video)}catch{}
   // Paint the last valid image before removing the video, then reveal the
   // live campus without a gap. The overlay cannot intercept player input.
   if(still)try{showDissolve(still)}catch{}
   try{stopMovie()}finally{end()}
  }
  function showDissolve(still){
   const overlay=el('canvas','paco-pixel-dissolve'),g=overlay.getContext('2d');
   if(!g)return;
   const vw=Math.max(1,window.innerWidth||still.width),vh=Math.max(1,window.innerHeight||still.height);
   const scale=Math.min(1,960/vw,720/vh),w=Math.round(vw*scale),h=Math.round(vh*scale);
   overlay.width=w;overlay.height=h;overlay.setAttribute('aria-hidden','true');overlay.style.pointerEvents='none';
   const fit=vw/vh<1.2?Math.min(w/still.width,h/still.height):Math.max(w/still.width,h/still.height);
   const fw=still.width*fit,fh=still.height*fit;
   g.drawImage(still,(w-fw)/2,(h-fh)/2,fw,fh);
   document.body.append(overlay);
   const size=Math.max(8,Math.round(w/64)),tiles=[];
   for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
    const noise=((Math.imul(x+13,73856093)^Math.imul(y+17,19349663))>>>0)/4294967295;
    const radial=Math.hypot(x/w-.5,y/h-.5)/.71;
    tiles.push({x,y,key:radial*.57+noise*.43});
   }
   tiles.sort((a,b)=>a.key-b.key);
   let raf=0,done=false,cleared=0;const start=performance.now();
   const remove=()=>{if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(deadline);overlay.remove()};
   const deadline=setTimeout(remove,1450);
   function fade(now){
    if(done)return;try{
     const t=Math.min(1,Math.max(0,(now-start)/1200)),target=Math.ceil(tiles.length*t);
     while(cleared<target){const p=tiles[cleared++];g.clearRect(p.x,p.y,size,size)}
     if(t<1)raf=requestAnimationFrame(fade);else remove();
    }catch{remove()}
   }
   raf=requestAnimationFrame(fade)
  }
  function change(next){
   if(finished||movieSession?.video!==video)return;
   index=Math.max(0,Math.min(total-1,next));requested=index;
   if(video.readyState>=1){try{video.currentTime=index*chapterSeconds+(video.paused?1.15:.03)}catch{}}
   update(index);
  }
  function next(){if(index===total-1)finish();else change(index+1)}
  logDialog(title,frames[0][1],[['Siguiente escena',next],['Omitir cinemática',finish]]);
  const buttons=document.getElementById('logOptions'),nextButton=buttons.children[0];
  const back=el('button','','Escena anterior');back.type='button';back.onclick=()=>change(index-1);
  const pause=el('button','','Pausar');pause.type='button';pause.onclick=()=>{if(video.paused)play();else video.pause()};
  buttons.append(back,pause);if(options.feature){back.hidden=true;nextButton.hidden=!reducedMotion;nextButton.textContent='Comenzar aventura';}
  const figure=el('figure','paco-film-frame paco-video-frame'),video=el('video','story-film paco-cinematic-video');
  video.playsInline=true;video.controls=!options.feature||reducedMotion;video.preload='auto';video.muted=!soundOn||!navigator.userActivation?.hasBeenActive;
  video.volume=.8;video.setAttribute('aria-label','Vídeo cinematográfico: '+title);video.setAttribute('disablepictureinpicture','');
  const progress=el('div','paco-film-progress');const bars=[];
  for(let i=0;i<total;i++){const b=el('span','');b.setAttribute('aria-hidden','true');progress.append(b);bars.push(b)}
  figure.append(video,progress);
  let endCard=null;
  if(options.endTitle){endCard=el('div','paco-film-endcard');endCard.hidden=true;endCard.append(el('small','',options.endSubtitle||''),el('strong','',options.endTitle));figure.append(endCard)}
  document.getElementById('missionBody').before(figure);
  dlg.classList.add('paco-film-mode','paco-movie-mode');if(options.feature)dlg.classList.add('paco-feature-mode');movieSession={video,events,figure,watchdog:null,loadTimeout:null,frameCallback:null};
  function update(i){
   index=i;document.getElementById('missionBody').textContent=frames[i][1];progress.setAttribute('aria-label','Escena '+(i+1)+' de '+total);
   bars.forEach((bar,j)=>bar.classList.toggle('seen',j<=i));nextButton.textContent=i===total-1?(options.buttonLabel||'Continuar aventura'):'Siguiente escena';back.disabled=i===0;
   figure.dataset.chapter=String(i+1);
  }
  function sync(){
   if(finished||movieSession?.video!==video)return;
   if(video.currentTime>lastTime+.015){lastTime=video.currentTime;lastProgress=performance.now()}
   rememberFrame();
   if(endCard)endCard.hidden=!(Number.isFinite(video.duration)&&video.currentTime>=Math.max(0,video.duration-4));
   if(requested!==null)return;
   const i=Math.min(total-1,Math.floor(video.currentTime/chapterSeconds));if(i!==index)update(i);
  }
  function updatePlay(){
   pause.textContent=video.paused?'Reproducir':'Pausar';pause.setAttribute('aria-pressed',String(video.paused));figure.dataset.paused=String(video.paused)
  }
  async function play(){
   if(finished||movieSession?.video!==video)return;
   try{await video.play()}catch{if(finished||movieSession?.video!==video)return;video.muted=true;try{await video.play()}catch{}}
   updatePlay();
  }
  on(video,'loadedmetadata',()=>{if(requested!==null){try{video.currentTime=requested*chapterSeconds+(video.paused?1.15:.03)}catch{requested=null}}else if(reducedMotion){try{video.currentTime=1.15}catch{}}});
  on(video,'seeked',()=>{requested=null;sync()});on(video,'timeupdate',sync);on(video,'play',updatePlay);on(video,'pause',updatePlay);
  on(video,'ended',()=>{requested=null;update(total-1);updatePlay();if(options.autoFinish&&!reducedMotion)finish()});
  on(video,'error',()=>{if(finished||movieSession?.video!==video)return;if(usingUHD){usingUHD=false;video.src='assets/films/'+name+'.mp4?v=80.7';if(!reducedMotion)play();return}finished=true;stopMovie();fallback()});
  on(document,'visibilitychange',()=>{if(document.hidden){wasPlaying=!video.paused;video.pause()}else if(wasPlaying&&!finished){wasPlaying=false;lastProgress=performance.now();play()}});
  // A missing ended event or decoder stall in the final fraction of the
  // film must not leave the mission dialog in a black, modal state.
  movieSession.watchdog=setInterval(()=>{
   if(finished||movieSession?.video!==video||!options.autoFinish||reducedMotion||document.hidden)return;
   rememberFrame();
   if(video.ended||(Number.isFinite(video.duration)&&video.duration>0&&video.duration-video.currentTime<=.12&&performance.now()-lastProgress>650))finish()
  },150);
  if(video.requestVideoFrameCallback){
   const remember=()=>{if(finished||movieSession?.video!==video)return;rememberFrame();movieSession.frameCallback=video.requestVideoFrameCallback(remember)};
   movieSession.frameCallback=video.requestVideoFrameCallback(remember)
  }
  const canUHD=!!options.feature&&['season-winter','finale-anime'].includes(name)&&((window.innerWidth||0)*(window.devicePixelRatio||1)>=2700)&&navigator.connection?.saveData!==true&&!!video.canPlayType('video/mp4; codecs="avc1.42c034"');
  // Prefer 1080p60 when UHD/60 decoding is unlikely to be smooth.
  function loadFilm(uhd){
   if(finished||movieSession?.video!==video)return;
   usingUHD=uhd;video.src='assets/films/'+name+(usingUHD?'-4k':'')+'.mp4?v=80.7';update(0);updatePlay();
   if(!reducedMotion)play();
  }
  if(canUHD&&navigator.mediaCapabilities?.decodingInfo){
   const request=navigator.mediaCapabilities.decodingInfo({type:'file',video:{contentType:'video/mp4; codecs="avc1.42c034"',width:3840,height:2160,bitrate:8500000,framerate:60}});
   Promise.race([request,new Promise(resolve=>setTimeout(()=>resolve(null),1000))]).then(info=>loadFilm(!!info?.supported&&!!info?.smooth)).catch(()=>loadFilm(false));
  }else loadFilm(false);
 }

 return {location,mission,tick,reset,clearDialog,context,frame,setPaused,movie,movieActive};
})();
