/* PACO V79.1 — bounded world-space surface response. No gameplay state mutations. */
const PacoEnvironment=(()=>{
 const CELL=4,MAX_TRACKS=96,MAX_MOTES=64,TAU=Math.PI*2;
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 const materialNames=['stone','grass','snow','wood','tile','concrete'];
 const maps=new WeakMap();let tracks=[],motes=[],last=null,travel=0,foot=0,clock=0,serial=0,sceneKey='',lastStep=null;
 let frameMean=16.7,workMean=0,samples=0,pressure=0,streak=0;
 function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 // A compact material field generated once from the original ungraded plates.
 // The shared map avoids expensive GPU readbacks during footsteps or rendering.
 function materialField(im,w,h,winter){
  if(!im?.width||!im?.height)return null;
  let entries=maps.get(im);if(!entries){entries=new Map();maps.set(im,entries)}
  const key=w+'x'+h+':'+Number(winter);if(entries.has(key))return entries.get(key);
  const cw=Math.ceil(w/CELL),ch=Math.ceil(h/CELL),c=surface(cw,ch),g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(im,0,0,cw,ch);const d=g.getImageData(0,0,cw,ch).data,field=new Uint8Array(cw*ch);
  for(let i=0;i<field.length;i++){
   const r=d[i*4],v=d[i*4+1],b=d[i*4+2],x=(i%cw+.5)*CELL,y=(Math.floor(i/cw)+.5)*CELL;
   field[i]=winter&&r>140&&v>150&&b>160&&b>=r*.94?2:v>r*1.09&&v>b*1.16?1:r>v*1.18&&v>b*1.18&&r<205&&x>1080&&x<1265&&y>690&&y<825?3:0;
  }
  const result={cw,ch,field};entries.set(key,result);return result;
 }
 function materialAt(name,x,y,im,w,h,winter=false){
  if(name==='library'||name==='library2')return 'wood';
  if(name==='warehouse'||name==='workshop')return 'concrete';
  if(name!=='campus')return 'tile';
  const f=materialField(im,w,h,winter);if(!f)return 'stone';
  const ix=Math.max(0,Math.min(f.cw-1,Math.floor(x/CELL))),iy=Math.max(0,Math.min(f.ch-1,Math.floor(y/CELL)));
  const counts=[0,0,0,0];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const xx=Math.max(0,Math.min(f.cw-1,ix+dx)),yy=Math.max(0,Math.min(f.ch-1,iy+dy));counts[f.field[yy*f.cw+xx]]++;
  }
  return materialNames[counts[2]>=5?2:counts[1]>=4?1:counts[3]>=5?3:0];
 }
 function reset(name=''){tracks.length=0;motes.length=0;last=null;travel=0;foot=0;lastStep=null;sceneKey=name;}
 function resetStride(){last=null;travel=0;lastStep=null}
 function rand(n){const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)}
 const colors={stone:['#9d8b73','#c7b497','#e5d0a5'],grass:['#486a36','#779b43','#c5d684'],snow:['#9ab8cf','#d5e8ef','#fff9ec'],wood:['#7e614a','#b18d65','#dcc09a'],tile:['#98a6a7','#ccd6d5','#f1ece0'],concrete:['#8b8f92','#b9b4ab','#e3d9c4']};
 function bounded(arr,item,max){if(arr.length>=max)arr.shift();arr.push(item)}
 function step(x,y,angle,mat,running,free,quality){
  foot=1-foot;const side=foot?1:-1,sx=x-Math.sin(angle)*side*4,sy=y+Math.cos(angle)*side*2;
  if(!free(sx,sy))return;
  const snow=mat==='snow',grass=mat==='grass',life=snow?14:grass?1.15:mat==='stone'?2.3:.55;
  bounded(tracks,{x:sx,y:sy,angle,mat,side,at:clock,life},MAX_TRACKS);
  lastStep={x:sx,y:sy,mat,at:clock,running};
  if(quality==='eco'&&!snow&&!grass)return;
  const count=quality==='eco'?1:running?5:3;
  for(let i=0;i<count;i++){
   const seed=++serial,a=angle+Math.PI+(rand(seed)-.5)*1.7,speed=(running?27:15)*(0.45+rand(seed+10));
   bounded(motes,{x:sx,y:sy,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.45,z:0,vz:(snow?15:grass?21:10)+rand(seed+21)*14,mat,at:clock,life:.36+rand(seed+31)*.33,seed},MAX_MOTES);
  }
 }
 function update(dt,o){
  if(o.scene!==sceneKey)reset(o.scene);
  const d=clamp(Number.isFinite(dt)?dt:0,0,.05);if(o.paused)return;
  clock+=d;tracks=tracks.filter(t=>clock-t.at<t.life);motes=motes.filter(t=>clock-t.at<t.life);
  for(const p of motes){p.x+=p.vx*d;p.y+=p.vy*d;p.z=Math.max(0,p.z+p.vz*d);p.vz-=68*d;p.vx*=Math.exp(-3*d);p.vy*=Math.exp(-3*d)}
  if(o.reduced||o.disabled||o.transition||!o.player.moving){resetStride();return}
  const {x,y}=o.player;if(!last){last={x,y};return}
  const dx=x-last.x,dy=y-last.y,dist=Math.hypot(dx,dy);if(dist>32){resetStride();last={x,y};return}
  if(dist<.01)return;
  const spacing=o.running?16:21,angle=Math.atan2(dy,dx);let next=spacing-travel;
  while(next<=dist){const px=last.x+dx*next/dist,py=last.y+dy*next/dist;step(px,py,angle,o.material(px,py),o.running,o.free,o.quality);next+=spacing}
  travel=(travel+dist)%spacing;last={x,y};
 }
 function visible(p,v,pad=24){return !v||p.x>=v.x-pad&&p.x<=v.x+v.w+pad&&p.y>=v.y-pad&&p.y<=v.y+v.h+pad}
 function clipFloor(c,p,regions,r=18){for(const o of regions||[]){if(o.maxX<p.x-r||o.minX>p.x+r||o.maxY<p.y-r||o.minY>p.y+r)continue;c.clip(o.inverse,'evenodd')}}
 function drawTracks(c,view,regions,light,quality,reduced){
  if(reduced)return;c.save();c.imageSmoothingEnabled=false;
  for(const t of tracks){
   if(!visible(t,view))continue;
   const age=(clock-t.at)/t.life,fade=1-clamp((age-.35)/.65),snow=t.mat==='snow',grass=t.mat==='grass';
   c.save();clipFloor(c,t,regions);c.translate(Math.round(t.x),Math.round(t.y));c.rotate(t.angle-Math.PI/2);
   const illumination=light?light(t.x,t.y):null;
   const alpha=illumination?clamp(.86+illumination.exposure*.35,.62,1):1;
   c.globalAlpha=fade*alpha*(snow?.7:grass?.64:.28);
   if(snow){
    // Two heel/toe impressions, pressed rim and shadow in the snow, not black stamps.
    c.fillStyle='#9fb7cb';c.fillRect(-3,-5,6,9);c.fillStyle='#718da8';c.fillRect(-2,-4,4,6);
    c.fillStyle='#bfd0dc';c.fillRect(-2,3,4,1);c.fillStyle='#e8f3f5';c.fillRect(-4,-4,1,7);c.fillRect(-3,-6,5,1);
    c.globalAlpha*=.68;c.fillStyle='#536c84';for(let i=0;i<3;i++)c.fillRect(-1,-3+i*2,3,1);
   }else if(grass){
    c.fillStyle='#395330';c.fillRect(-6,-2,12,4);c.fillStyle='#99bb5a';for(let i=-5;i<6;i+=2){c.fillRect(i,-3,1,4);c.fillRect(i+1,-4,1,2)}
   }else{
    c.fillStyle=colors[t.mat][0];c.fillRect(-3,-4,6,2);c.fillRect(-2,-1,4,3);c.fillStyle=colors[t.mat][1];c.fillRect(-3,2,6,1);
   }
   c.restore();
  }
  c.restore();
 }
 function drawMotes(c,view,regions,light,quality,reduced){
  if(reduced)return;c.save();c.imageSmoothingEnabled=false;let count=0;
  for(const p of motes){
   if(!visible(p,view)||count++>=(quality==='eco'?16:MAX_MOTES))continue;
   const a=clamp(1-(clock-p.at)/p.life),x=Math.round(p.x),y=Math.round(p.y-p.z),col=colors[p.mat];
   c.save();clipFloor(c,p,regions,20);
   const exposure=light?light(p.x,p.y).exposure:0;
   if(quality!=='eco'){c.globalAlpha=a*.15;c.fillStyle='#203340';c.fillRect(x-2,Math.round(p.y),4,1)}
   c.globalAlpha=a*clamp(.84+exposure*.6,.48,1);
   c.fillStyle=col[p.seed%3];const size=p.mat==='snow'?2:p.mat==='grass'?2:1+p.seed%2;
   c.fillRect(x,y,size,size);if(p.mat==='grass'){c.fillStyle=col[2];c.fillRect(x+1,y-2,1,2)}else if(p.mat==='snow'){c.fillStyle=col[2];c.fillRect(x,y,1,1)}
   c.restore();
  }
  c.restore();
 }
 function impulse(){if(!lastStep)return null;const age=clock-lastStep.at;if(age>.65)return null;return {...lastStep,strength:(lastStep.running?1:.55)*(1-age/.65)}}
 // Measure real RAF interval and render workload. Only optional effects adapt;
 // resolution, gameplay, collision and player timing are never downgraded.
 function measure(interval,work,quality){
  if(!Number.isFinite(interval)||interval<4||interval>150||!Number.isFinite(work))return;
  samples++;frameMean+=(interval-frameMean)*.06;workMean+=(work-workMean)*.08;
  if(quality!=='auto'){pressure=0;streak=0;return}
  // A stable period must not create a debt of good frames before responding to overload.
  if(frameMean>25&&workMean>12)streak=Math.min(240,Math.max(0,streak)+1);else streak=Math.max(-240,Math.min(0,streak)-1);
  if(streak>=75){pressure=Math.min(2,pressure+1);streak=0}else if(streak<=-180){pressure=Math.max(0,pressure-1);streak=0}
 }
 function effectQuality(quality){return quality==='auto'&&pressure>=2?'eco':quality}
 function diagnostics(){return {tracks:tracks.length,motes:motes.length,lastStep:lastStep&&{...lastStep},scene:sceneKey,frameMs:frameMean,workMs:workMean,samples,pressure}}
 return {materialAt,reset,resetStride,update,drawTracks,drawMotes,impulse,measure,effectQuality,diagnostics,limits:{tracks:MAX_TRACKS,motes:MAX_MOTES}};
})();
