// Native pixel coordinates, independent of camera zoom and gameplay hitboxes.
const CampusNature=(()=>{
 const {sin,cos,PI,round}=Math,turn=2*PI;
 function sheet(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas;
 }
 // Tail, paired fins and spine are articulated independently in local space.
 // Rasterize once, with hard edges and a one-pixel submerged outline.
 const size=48,count=40;
 const ivory=['#578aa5','#a9d9e2','#fff3d8','#fffef4'];
 const vermilion=['#902843','#dc4326','#ff7923','#ffd36a'];
 const gold=['#af4b25','#ef8320','#ffc532','#fff49a'];
 const ink=['#123558','#24466a','#446184','#82a7bd'];
 const radius=[2,2,2,3,3,4,4,4,5,5,5,6,6,6,6,6,6,6,6,6,6,5,5,5,5,4,4,3,2];
 function scales(kind,x,y){
  const spot=(a,b,r)=> (x-a)**2+(y-b)**2<=r*r;
  if(kind===1)return spot(9,2,3)||spot(18,-4,3)?vermilion:gold;
  if(kind===2)return spot(22,0,4)?vermilion:ivory;
  if(kind===3&&(spot(8,-2,4)||spot(17,3,4)||spot(23,-4,2)))return ink;
  return spot(22,-1,4)||spot(12,-3,4)||spot(6,2,3)||spot(15,1,2)?vermilion:ivory;
 }
 function pose(kind,a){
  const tile=sheet(size,size),c=tile.getContext('2d');
  const line='#0c425b',fin=kind===1?gold:ivory;
  function dot(x,y,color){
   c.fillStyle=color;c.fillRect(12+x,24+round(y),1,1);
  }
  function spine(x){
   const u=(24-x)/34;
   return sin(a-3*u)*9*u*u;
  }
  for(let i=0;i<=10;i++){
   const x=-i,edge=round(1+i*.63),fork=Math.max(0,(i-6)*1.04);
   for(let j=-edge;j<=edge;j++){
    if(Math.abs(j)<fork)continue;
    dot(x,spine(x)+j,fin[Math.abs(j)===edge?1:i<4?0:(i+Math.abs(j)*2)%5<2?3:2]);
   }
  }
  for(const side of [-1,1]){
   const beat=(1+sin(a+side*.65))*.5;
   for(let i=0;i<8;i++){
    const end=round(4+Math.sin(i*.42)*(3+beat*3));
    for(let j=3;j<=end;j++){
     const x=11+i+round(beat*(j-3)*.6);
     dot(x,spine(x)+side*j,fin[j===end?1:i%3===0?3:2]);
    }
   }
  }
  for(let x=0;x<radius.length;x++){
   const r=radius[x];
   for(let j=-r;j<=r;j++){
    const color=scales(kind,x,j);
    const shade=Math.abs(j)===r?0:j>r-3||j===1&&x%3===1?1:j===-2&&x%4!==0||j===-3&&x%4===0?3:2;
    dot(x,spine(x)+j,color[shade]);
   }
  }
  for(const side of [-1,1]){
   for(let j=2;j<=4;j++)dot(19+(j===4?1:0),side*j,'#995134');
   for(let i=0;i<3;i++)for(let j=3;j<=4;j++)dot(23+i,side*j,'#0b213b');
   dot(25,side*3,'#ffffff');
  }
  dot(28,0,'#bb5651');
  for(let i=8;i<17;i++)dot(i,spine(i),i%3?'#ffe7a3':'#fffbdb');
  const out=sheet(size,size),o=out.getContext('2d');
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])o.drawImage(tile,x,y);
  o.globalCompositeOperation='source-in';o.fillStyle=line;o.fillRect(0,0,size,size);
  o.globalCompositeOperation='source-over';o.drawImage(tile,0,0);
  return out;
 }
 let atlas;
 function sprites(){
  if(atlas)return atlas;
  atlas=sheet(size*count,size*8);
  const c=atlas.getContext('2d');
  for(let k=0;k<4;k++)for(let i=0;i<count;i++)c.drawImage(pose(k,i*turn/count),size*i,k*size);
  c.drawImage(atlas,0,size*4);
  c.globalCompositeOperation='source-atop';c.fillStyle='#032a40';c.fillRect(0,size*4,atlas.width,size*4);
  return atlas;
 }
 // Keep lap offsets (radians) independent from the small sprite scale.
 const east={cx:1157,cy:825,rx:38,ry:21,tilt:-.29,speed:.65};
 const west={cx:1074,cy:839,rx:37,ry:19,tilt:.16,speed:-.59};
 const school=[
  {...east,offset:0,scale:.62}, {...east,offset:PI,scale:.54},
  {...west,offset:.8,scale:.50}, {...west,offset:PI+.8,scale:.57}
 ];
 function fishScale(k){return school[k].scale}
 // Share the exact same school and animated atlas with the fishing activity.
 // Each pair shares a bounded current but varies its speed and radial
 // position with incommensurate time frequencies, so laps never lock to a loop.
 // Same deterministic coordinate function is used by the fishing handoff.
 function swimmingPoint(k,t){
  const {cx,cy,rx,ry,tilt,speed,offset}=school[k],group=k<2?0:1;
  const lap=t*speed+offset;
  const a=lap+sin(3*lap)*.065+sin(t*.137+group*.9)*.26+sin(t*.271+group*.8)*.08;
  const radial=.92+.08*sin(t*.169+group*1.8),dx=rx*cos(a)*radial,dy=ry*sin(a)*radial;
  return {x:cx+dx*cos(tilt)-dy*sin(tilt),y:cy+dy*cos(tilt)+dx*sin(tilt),lap};
 }
 function swimmer(k,t){
  const p=swimmingPoint(k,t),past=swimmingPoint(k,t-.025),next=swimmingPoint(k,t+.025),s=fishScale(k);
  return {x:p.x,y:p.y,angle:Math.atan2(next.y-past.y,next.x-past.x),s,
   frame:((round((t*(1.26+k*.08)+k+.15*sin(3*p.lap))*count)%count)+count)%count};
 }
 function fish(c,k,x,y,angle,s,frame,alpha=1,shadow=false){
  // Defensive bound: no caller can turn a phase angle into a giant sprite.
  s=Number.isFinite(s)?Math.max(.35,Math.min(.68,s)):fishScale(k);
  const image=sprites(),u=((frame%count+count)%count)*size;
  c.save();c.translate(x,y);c.rotate(angle);c.imageSmoothingEnabled=false;
  if(shadow){c.save();c.translate(1.5,3);c.globalAlpha*=.3*alpha;c.drawImage(image,u,(k+4)*size,size,size,-27*s,-24*s,size*s,size*s);c.restore()}
  c.globalAlpha*=alpha;c.drawImage(image,u,k*size,size,size,-27*s,-24*s,size*s,size*s);c.restore();
 }
 function swim(c,t,eco){
  const hidden=typeof PacoExplore!=='undefined'?PacoExplore.engagedFish():-1;
  c.save();c.imageSmoothingEnabled=false;
  for(let k=0;k<school.length;k++){
   if(k===hidden)continue;
   const {x,y,angle,s,frame}=swimmer(k,t);
   if(!eco){
    c.save();c.translate(x,y);const p=(t*.81+k*.37)%1;
    c.globalAlpha=.46*(1-p);c.strokeStyle='#baffff';c.lineWidth=.85;
    c.beginPath();c.ellipse(-cos(angle)*p*9,-sin(angle)*p*9,3+8*p,1.5+4*p,0,.14,2.8);c.stroke();c.restore();
   }
   fish(c,k,x,y,angle,s,frame,.95,!eco);
  }
  c.restore();
 }
 // A travelling gust with a long lull and shorter ripples behind the crest.
 function gust(x,y,t){
  const a=t-x/205-y/460;
  return (.5+.5*sin(a*1.31+.45*sin(a*.63)))**3;
 }
 const leaf=sheet(60,9);
 const colors=[['#376727','#78b529','#c5ed4a','#fff682'],['#944428','#ef9223','#ffcb41','#fff792'],
 ['#bd3264','#f976a0','#ffadc6','#fff6e9'],['#648dbc','#a6dfff','#e0f9ff','#ffffff'],['#153147','#153147','#153147','#153147']];
 const pattern=['        333','     233332','   23333321','  22333221',' 12332211',' 1322110','021110','0'];
 colors.forEach((palette,i)=>{
  const c=leaf.getContext('2d');
  pattern.forEach((row,y)=>[...row].forEach((v,x)=>{
   if(v!==' '){c.fillStyle=palette[+v];c.fillRect(i*12+x,y,1,1)}
  }));
 });
 // Isolate actual foliage from the graded plate. Irregular, feathered edges
 // follow the bright leaf tips instead of moving hard discs of background.
 const crowns=new WeakMap();
 function foliage(art,trees,source){
  if(crowns.has(art))return crowns.get(art);
  const tiles=sheet(48*12,46*trees.length),ctx=tiles.getContext('2d');
  const tips=[[-39,5],[34,10],[-5,-26],[2,20],[29,-17],[-25,-15],[-19,9],[9,-3],[50,18],[-49,20],[18,28],[-6,32]];
  const groups=trees.map(([x,y],i)=>tips.map(([dx,dy],j)=>{
   const l=x+dx-24,h=y+dy-23;
   ctx.drawImage(art,l,h,48,46,j*48,i*46,48,46);
   return {l,h,dx,dy,j};
  }));
  const pixels=ctx.getImageData(0,0,tiles.width,tiles.height),d=pixels.data;
  // Derive coverage from the unlit leaves so a darker sky cannot thin the wind layer.
  for(const [i,group] of groups.entries())for(const {l,h,j} of group)
   ctx.drawImage(source,l,h,48,46,j*48,i*46,48,46);
  const mask=ctx.getImageData(0,0,tiles.width,tiles.height).data;
  for(let y=0,p=0;y<tiles.height;y++)for(let x=0;x<tiles.width;x++,p+=4){
   const u=x%48-24,v=y%46-23;
   const edge=19-Math.hypot(u*.84,v)+2*sin(x*.59)+1.6*cos(y*.68+x*.28);
   const light=Math.max(mask[p],mask[p+1],mask[p+2]);
   d[p+3]=255*Math.min(1,Math.max(0,edge/5))*Math.min(1,light/113);
  }
  ctx.putImageData(pixels,0,0);
  const result={tiles,groups};crowns.set(art,result);return result;
 }
 function breeze(c,art,trees,t,impact,eco,winter,source=art,step=null,view=null){
  const {tiles,groups}=foliage(art,trees,source);
  c.save();c.imageSmoothingEnabled=false;
  for(let i=0;i<trees.length;i++){
   if(winter&&i===2)continue;
   const [x,y]=trees[i],wind=gust(x,y,t),shake=i===3?impact:0;
   if(view&&(x<view.x-180||x>view.x+view.w+180||y<view.y-180||y>view.y+view.h+180))continue;
   const proximity=step?Math.max(0,1-Math.hypot(step.x-x,step.y-y-75)/95)*step.strength:0;
   for(const b of groups[i]){
    if(eco&&b.j>=6)break;
    const phase=t*3.4-x*.017-b.dx*.036+b.dy*.04;
    const response=proximity*4.5*sin(phase*1.4+b.j*.8);
    const sway=gust(x+b.dx,y+b.dy,t)*(5.7-b.dy*.065)+sin(phase)*(1.25+wind*1.9)+response;
    const lift=sin(phase*1.35+b.j)*(.7+wind*1.35)-sway*.31;
    c.drawImage(tiles,b.j*48,i*46,48,46,b.l+sway+shake,b.h+lift,48,46);
   }
   for(let j=0;j<(eco?3:9);j++){
    const seed=i*17+j*2.41,p=(seed+t*(.18+.021*(j%4)))%1;
    const start=y-18+sin(seed*7)*27;
    const travel=t-p/(.18+.021*(j%4));
    const drift=gust(x,start,travel+1);
    const px=x+sin(seed)*47+p*(78+drift*108)+sin(p*11+seed)*12+wind*10+proximity*9*sin(seed+t);
    const py=start+131*p+12*cos(seed+p*14)-wind*11;
    const a=seed+p*10+wind,scale=.62+(j%4)*.13;
    const type=winter?3:i===4||i===6?2:j%4===1?1:0;
    c.save();c.translate(px,py);
    const fade=Math.min(1,p*8,(1-p)*6);
    if(!eco){
     c.globalAlpha=fade*.25;c.drawImage(leaf,48,0,12,9,2,32*(1-p)+6,10*scale,4);
    }
    c.globalAlpha=fade;c.rotate(a*.65+sin(a));c.scale(scale,scale*(.18+.82*Math.abs(cos(a))));
    c.drawImage(leaf,12*type,0,12,9,-6,-4,12,9);c.restore();
   }
  }
  c.restore();
 }
 return {swim,breeze,gust,sprites,swimmer,fish,fishScale};
})();
