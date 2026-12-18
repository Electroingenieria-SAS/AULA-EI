/* V79.3 — contextual resident activities, approved character silhouettes and autonomous wildlife. */
const PacoLiving=(()=>{
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
 const sheets=new Map();let residentArt=null,wild=[],clock=0,scene='',celebrateUntil=0,placed=false;
 const seed=s=>[...s].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
 async function prepare(load){residentArt=await load(PACO_RESIDENT_ART);if(residentArt.width!==768||residentArt.height!==256)throw Error('Atlas de actividades incompleto')}
 function reset(name=''){scene=name;clock=0;wild=[];placed=false;celebrateUntil=0}
 function celebrate(){celebrateUntil=clock+4.5}
 // Directional, authored poses replace the universal floating props. All
 // anchors stay at the soles; dialogue and the one-shot greeting take priority.
 function roleVisual(n,base,o){
  if(o.speaking||o.moving||base.state==='greeting')return base;
  const phase=clock+(seed(n.id)%157)*.063;
  if(o.enabled&&(o.dancing&&o.distance<145||clock<celebrateUntil&&o.distance<210))
   return {...base,frame:[0,1,2,1][Math.floor(phase*3)%4],breath:Math.sin(phase*5)*.012,state:'celebrate'};
  if(n.activity==='trees'||n.activity==='pond'){
   const period=n.activity==='trees'?13.4:10.8,age=phase%period;
   const pose=o.enabled&&age>period*.61&&age<period*.85?1:0;
   return {...base,frame:0,state:n.activity,activityTile:(n.activity==='trees'?0:2)+pose,
    breath:o.enabled?Math.sin(phase*1.8)*.004:0,lean:o.enabled?Math.sin(phase*.73)*.004:0};
  }
  if(n.activity==='coach'&&o.enabled){
   const age=phase%16;
   return {...base,frame:age>10.5&&age<12.6?1:0,state:'warmup',breath:Math.sin(phase*2.4)*.012,lean:Math.sin(phase*.7)*.014};
  }
  // Mission staff remain attentive instead of producing artificial objects.
  return {...base,frame:0,lean:o.enabled?Math.sin(phase*.69)*.008:0};
 }
 function drawActivity(c,n,h,v){
  if(!residentArt||!Number.isInteger(v.activityTile))return false;
  const scale=h/244,breath=v.breath||0,lean=v.lean||0;
  c.save();c.translate(n.x,n.y);c.transform(1,0,-lean,1,0,0);c.scale((n.activity==='trees'?-1:1)*(1-breath*.4),1+breath);
  c.imageSmoothingEnabled=Math.hypot(c.getTransform().a,c.getTransform().b)*scale<1;c.imageSmoothingQuality='high';
  c.drawImage(residentArt,192*v.activityTile,0,192,256,-96*scale,-250*scale,192*scale,256*scale);c.restore();return true;
 }
 function spawn(o){
  if(placed||scene!=='campus')return;placed=true;
 const anchors=[[574,329],[855,335],[356,510],[1110,550],[468,864],[1220,480],[1060,902],[782,730],[437,340],[982,600]];
  for(let i=0;i<anchors.length;i++){
   const [x,y]=anchors[i];let p=null;for(const dy of [0,12,-12,24,-24,40,-40])for(const dx of [0,12,-12,24,-24,40,-40]){if(!p&&o.free(x+dx,y+dy))p={x:x+dx,y:y+dy}}
   if(p)wild.push({...p,homeX:p.x,homeY:p.y,id:i,type:i<5?'bird':'butterfly',z:i<5?0:10,mode:'rest',age:0,vx:0,vy:0,dir:i%2?1:-1});
  }
 }
 function update(dt,o){
  if(o.scene!==scene)reset(o.scene);if(!o.enabled)return;dt=clamp(dt,0,.05);clock+=dt;spawn(o);
  for(const w of wild){
   w.age+=dt;const dx=w.x-o.player.x,dy=w.y-o.player.y,d=Math.hypot(dx,dy);
   if(w.type==='bird'){
    if(w.mode==='rest'&&d<85&&!o.fishing){w.mode='takeoff';w.age=0;const a=Math.atan2(dy,dx);w.vx=Math.cos(a)*76;w.vy=Math.sin(a)*37-17;w.dir=w.vx>=0?1:-1;o.onBird?.(w)}
    if(w.mode==='takeoff'){w.x+=w.vx*dt;w.y+=w.vy*dt;w.z=Math.min(58,w.z+dt*69);if(w.age>1.15){w.mode='return';w.age=0}}
    if(w.mode==='return'){const q=clamp(w.age/3.5);w.x=lerp(w.x,w.homeX,dt*1.6);w.y=lerp(w.y,w.homeY,dt*1.6);w.z=58*(1-q);if(q===1){w.x=w.homeX;w.y=w.homeY;w.z=0;w.mode='rest';w.age=0}}
   }else{const t=clock*(1.15+w.id*.045)+w.id;const tx=w.homeX+Math.sin(t)*24,ty=w.homeY+Math.cos(t*.86)*15,avoid=d<55?(1-d/55)*35:0;
    w.x=lerp(w.x,tx+(d>0?dx/d*avoid:0),dt*3);w.y=lerp(w.y,ty+(d>0?dy/d*avoid:0),dt*3);w.z=13+Math.sin(t*3)*5;w.dir=Math.cos(t)>0?1:-1
   }
  }
 }
 function wildlifeSprite(type,frame,night=false){
  const key=type+':'+frame+':'+Number(night);if(sheets.has(key))return sheets.get(key);
  const c=document.createElement('canvas');c.width=32;c.height=28;const g=c.getContext('2d');const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  if(type==='bird'){
   r(8,12,14,9,'#3a3c43');r(5,14,7,4,'#4b4b54');r(9,11,12,8,'#8a7965');r(10,16,10,5,'#c8b18b');r(18,8,8,8,'#746757');r(20,9,6,5,'#b6a180');r(24,11,2,2,'#242a30');r(26,13,4,2,'#d5a35b');r(12,20,2,3,'#6c5843');r(19,20,2,3,'#6c5843');
   if(frame===0){r(9,12,10,6,'#56535a');r(11,12,7,2,'#a3977e');r(8,16,4,2,'#353d46')}
   else {const y=frame===1?3:frame===2?7:14;r(10,y,9,13,'#494e59');r(12,y,5,10,'#9d998b');r(10,y+1,2,5,'#d5c7a8');r(7,y+3,4,8,'#555965')}
  }else{
   const col=night?'#f3d291':'#d88946',shade=night?'#8d9760':'#865139',hi=night?'#fff0b2':'#ffd78a',w=[3,7,11,7][frame%4];
   for(const side of [-1,1]){const x=side<0?16-w:16;r(x,6,w,9,shade);r(x+(side<0?1:0),7,w-1,7,col);r(x+(side<0?1:0),9,Math.max(1,w-3),3,hi);r(x+(side<0?2:0),15,Math.max(1,w-2),5,shade);r(x+(side<0?2:0),15,Math.max(1,w-3),3,col)}
   r(15,8,2,13,'#383039');r(13,5,1,3,'#383039');r(18,5,1,3,'#383039')
  }
  sheets.set(key,c);return c;
 }
 function drawWild(c,w,quality,night,winter,light){
  if(w.type==='butterfly'&&(night||winter))return;
  const bird=w.type==='bird',size=bird?25:17,frame=bird?w.mode==='rest'?0:1+Math.floor(clock*14+w.id)%3:Math.floor(clock*12+w.id)%4,art=wildlifeSprite(w.type,frame,night);
  c.save();c.imageSmoothingEnabled=false;
  if(quality!=='eco'){c.globalAlpha=clamp(.27-w.z*.003,.06,.27);c.fillStyle='#263743';c.beginPath();c.ellipse(w.x+2,w.y, bird?8:4,2.5,0,0,TAU);c.fill()}
  c.globalAlpha=night?.65:1;c.translate(Math.round(w.x),Math.round(w.y-w.z));c.scale(w.dir,1);c.drawImage(art,-size/2,-size*.78,size,size*28/32);c.restore();
 }
 function diagnostics(){return {scene,clock,wildlife:wild.map(w=>({id:w.id,x:w.x,y:w.y,z:w.z,type:w.type,mode:w.mode})),activityAtlas:!!residentArt,wildSprites:sheets.size}}
 return {prepare,reset,celebrate,roleVisual,drawActivity,update,wildlife:()=>wild,drawWild,wildlifeSprite,diagnostics};
})();
