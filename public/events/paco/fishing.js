/* V78.3: fishing uses the existing pond and existing animated fish atlas. */
const PacoFishing=(()=>{
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 const castTime=.72,liftTime=1.05,required=3;
 const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
 function newRound(o,kind,assisted){
  return {o,water:{...o.water},kind,assisted,phase:'ready',elapsed:0,total:0,wait:2.1+(kind%3)*.52,success:0,strain:0,engaged:false,fish:null,feedback:'',feedbackAt:0};
 }
 function phase(r,p){r.phase=p;r.elapsed=0}
 function gauge(r){return .5+.46*Math.sin(r.elapsed*(r.assisted?3.1:4.2)-Math.PI/2)}
 function safeBand(r){return r.assisted?[.27,.73]:[.34,.66]}
 function good(r){const [a,b]=safeBand(r),v=gauge(r);return v>=a&&v<=b}
 function action(r){
  if(!r)return null;
  if(r.phase==='ready'||r.phase==='miss'){r.success=0;r.strain=0;r.engaged=false;r.fish=null;r.feedback='';phase(r,'cast');return 'cast'}
  if(r.phase==='bite'){phase(r,'reel');return 'hook'}
  if(r.phase==='reel'){
   if(good(r)){r.success++;r.strain=Math.max(0,r.strain-1);r.feedback='¡Buen ritmo!';r.feedbackAt=r.total;phase(r,r.success>=required?'lift':'reel');return 'reel'}
   r.strain++;r.feedback='Demasiada tensión';r.feedbackAt=r.total;phase(r,r.strain>=3?'miss':'reel');if(r.phase==='miss')r.engaged=false;return 'strain'
  }
  if(r.phase==='caught')return 'release';
  return null;
 }
 function tick(r,dt){
  r.elapsed+=clamp(dt,0,.05);r.total+=clamp(dt,0,.05);
  if(r.phase==='cast'&&r.elapsed>=castTime){phase(r,'wait');return 'splash'}
  if(r.phase==='wait'&&r.elapsed>=r.wait){phase(r,'bite');return 'bite'}
  if(r.phase==='bite'&&r.elapsed>=(r.assisted?3.3:2.2)){phase(r,'miss');r.engaged=false;return 'miss'}
  if(r.phase==='reel'&&r.elapsed>=3.6){r.strain++;r.feedback='El pez tira del sedal';r.feedbackAt=r.total;phase(r,r.strain>=3?'miss':'reel');if(r.phase==='miss')r.engaged=false;return 'strain'}
  if(r.phase==='lift'&&r.elapsed>=liftTime){phase(r,'caught');return 'caught'}
  return null;
 }
 function rig(r,player,height,reduced=false){
  const w=r.water,sign=w.x>=player.x?1:-1,hand={x:player.x+sign*height*.12,y:player.y-height*.45};
  const forward=angle(hand,w),q=r.phase==='cast'?smooth(clamp(r.elapsed/castTime)):1;
  const pull=r.phase==='reel'?.12+.08*r.strain:r.phase==='lift'?.36:r.phase==='caught'?.28:0;
  const swing=r.phase==='ready'||r.phase==='miss'?-0.95:r.phase==='cast'?-1.25*(1-q):0;
  const direction=forward+swing-pull,rodLength=height*.60;
  const tip={x:hand.x+Math.cos(direction)*rodLength,y:hand.y+Math.sin(direction)*rodLength-height*.20};
  const lift=r.phase==='lift'?smooth(clamp(r.elapsed/liftTime)):r.phase==='caught'?1:0;
  const bob=(r.phase==='bite'&&!reduced?Math.sin(r.elapsed*24)*1.8:0);
  // The surface contact remains at a single fixed central point. Only
  // airborne tackle changes location on cast/retrieval.
  let end={x:w.x,y:w.y+bob};
  if(r.phase==='cast')end={x:mix(tip.x,w.x,q),y:mix(tip.y,w.y,q)-Math.sin(Math.PI*q)*height*.55};
  if(r.phase==='lift'||r.phase==='caught')end={x:mix(w.x,tip.x,lift),y:mix(w.y,tip.y+13,lift)-Math.sin(Math.PI*lift)*height*.38};
  return {hand,tip,end,lift,grounded:['wait','bite','reel'].includes(r.phase)};
 }
 function drawRig(c,r,player,height,reduced=false){
  const {hand,tip,end,lift,grounded}=rig(r,player,height,reduced);
  const mid={x:mix(hand.x,tip.x,.55),y:mix(hand.y,tip.y,.55)+4};
  c.save();c.lineCap='round';c.lineJoin='round';
  const stroke=(color,width,fn)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();fn();c.stroke()};
  const rod=()=>{c.moveTo(hand.x,hand.y);c.quadraticCurveTo(mid.x,mid.y,tip.x,tip.y)};
  stroke('#292b30',4,rod);stroke('#9b6e43',2.7,rod);stroke('#f0cc8d',.85,rod);
  c.fillStyle='#253b46';c.fillRect(Math.round(hand.x)-3,Math.round(hand.y)-3,6,6);c.fillStyle='#c5ae78';c.fillRect(Math.round(hand.x)-1,Math.round(hand.y)-2,3,3);
  if(r.phase==='ready'||r.phase==='miss'){c.restore();return}
  const line=()=>{c.moveTo(tip.x,tip.y);c.quadraticCurveTo(mix(tip.x,end.x,.55),mix(tip.y,end.y,.5)+(r.phase==='reel'?0:5),end.x,end.y)};
  stroke('#163c4caa',1.65,line);stroke('#e7ead4',.72,line);
  if(grounded){
   // Clip bobber, waves and immersed tackle to the exact original wet mask.
   c.save();CampusWeather.clipWater(c);
   const t=reduced?0:r.elapsed;
   for(let i=0;i<3;i++){const a=(t*.85+i/3)%1;c.globalAlpha=(1-a)*.48;c.strokeStyle='#e1fff5';c.lineWidth=.9;c.beginPath();c.ellipse(r.water.x,r.water.y,3+a*13,1.5+a*6,0,0,Math.PI*2);c.stroke()}
   c.globalAlpha=1;c.fillStyle='#1d4650';c.fillRect(Math.round(end.x)-3,Math.round(end.y)-4,6,8);
   c.fillStyle='#fff1cc';c.fillRect(Math.round(end.x)-2,Math.round(end.y)-4,4,3);c.fillStyle='#d26146';c.fillRect(Math.round(end.x)-2,Math.round(end.y)-1,4,3);
   c.fillStyle='#f6cd91';c.fillRect(Math.round(end.x)-1,Math.round(end.y)-4,1,3);c.restore();
  }else if(r.phase==='cast'){
   c.fillStyle='#e8e2c7';c.fillRect(Math.round(end.x)-1,Math.round(end.y)-2,3,4);c.fillStyle='#b94d3f';c.fillRect(Math.round(end.x)-1,Math.round(end.y),3,2)
  }else if(r.phase==='lift'||r.phase==='caught'){
   CampusNature.fish(c,r.kind,end.x,end.y+7,Math.PI/2,CampusNature.fishScale(r.kind)*1408/1448,reduced?0:Math.floor(r.total*25)%40,1,false);
   if(!reduced&&r.phase==='lift')for(let i=0;i<6;i++){const q=(r.elapsed*2+i/6)%1;c.globalAlpha=(1-q)*.7;c.fillStyle='#d8f5e9';c.fillRect(end.x+(i-2.5)*q*5,end.y+q*16,2,3)}
  }
  c.restore();
 }
 function followFish(r,time,dt){
  if(!['wait','bite','reel'].includes(r.phase))return;
  const origin=CampusNature.swimmer(r.kind,time);
  if(!r.engaged){if(r.phase==='wait'&&r.elapsed<r.wait*.38)return;r.engaged=true;const world=CampusWeather.nativeToWorld(origin.x,origin.y);r.fish={...world,angle:origin.angle}}
  const f=r.fish;if(!f)return;
  const t=r.total,a=t*1.9,spread=r.phase==='wait'?11:r.phase==='reel'?5:2;
  const target={x:r.water.x+Math.cos(a)*spread,y:r.water.y+Math.sin(a)*spread*.65};
  const heading=angle(f,target),delta=Math.atan2(Math.sin(heading-f.angle),Math.cos(heading-f.angle));f.angle+=delta*Math.min(1,dt*7);
  const dist=Math.hypot(target.x-f.x,target.y-f.y),step=Math.min(dist,dt*(r.phase==='wait'?30:42));if(dist>1e-4){f.x+=(target.x-f.x)/dist*step;f.y+=(target.y-f.y)/dist*step}
 }
 function drawFish(c,r,reduced=false){
  if(!r.engaged||!r.fish||!['wait','bite','reel'].includes(r.phase))return;
  c.save();CampusWeather.clipWater(c);
  const f=r.fish;CampusNature.fish(c,r.kind,f.x,f.y,f.angle,CampusNature.fishScale(r.kind)*1408/1448,reduced?0:Math.floor(r.total*23)%40,.92,true);c.restore()
 }
 return {newRound,action,tick,rig,drawRig,followFish,drawFish,gauge,good,safeBand,required,castTime,liftTime};
})();
