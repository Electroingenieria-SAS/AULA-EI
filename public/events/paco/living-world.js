/* V79.4 — habitat-driven procedural fauna and contextual residents. */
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
 // All wildlife travels within a small habitat, using bounded, collision-checked
 // curves. These are decorative actors: they do not affect the game/quest state.
 const species={
  bird:{radius:96,speed:[23,39],lift:48,flee:85,wait:[9,18],size:29},
  butterfly:{radius:112,speed:[11,23],lift:18,flee:42,wait:[.55,2.5],size:24},
  bee:{radius:65,speed:[17,30],lift:13,flee:27,wait:[.4,1.8],size:18},
  dragonfly:{radius:105,speed:[24,40],lift:25,flee:42,wait:[.35,1.25],size:24},
  rabbit:{radius:75,speed:[14,24],lift:0,flee:68,wait:[3,8],size:34},
  squirrel:{radius:78,speed:[17,29],lift:0,flee:72,wait:[2,6],size:36},
  firefly:{radius:70,speed:[9,17],lift:14,flee:30,wait:[.25,1.2],size:15}
 };
 const habitats=[
  ['bird',574,329],['bird',855,335],['bird',356,510],['bird',1110,550],['bird',468,864],
  ['butterfly',1220,480],['butterfly',1060,902],['butterfly',782,730],['butterfly',437,340],['butterfly',982,600],
  ['bee',1034,510],['bee',521,460],['bee',865,680],
  ['dragonfly',988,690],['dragonfly',1110,910],['dragonfly',1240,650],
  ['rabbit',350,690],['rabbit',560,790],['rabbit',1050,425],
  ['squirrel',244,480],['squirrel',870,410],['squirrel',1150,520],
  ['firefly',405,510],['firefly',690,580],['firefly',1015,690],['firefly',1145,900],['firefly',522,865]
 ];
 const active=(w,night,winter)=>w.type==='bird'||w.type==='rabbit'||(w.type==='squirrel'&&!night)
  ||(!winter&&(w.type==='firefly'?night:!night));
 const rand=w=>{let n=w.rng;n^=n<<13;n^=n>>>17;n^=n<<5;w.rng=n>>>0;return w.rng/4294967296};
 const range=(w,a,b)=>lerp(a,b,rand(w));
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const ground=(x,y)=>({x,y});
 const smooth=t=>t*t*(3-2*t);
 function spawn(o){
  if(placed||scene!=='campus')return;placed=true;
  for(let i=0;i<habitats.length;i++){
   const [type,x,y]=habitats[i];let p=null;
   for(const radius of [0,12,24,36,52,72,90]){
    for(let k=0;k<(radius?16:1);k++){
     const a=k*TAU/16,px=Math.round(x+Math.cos(a)*radius),py=Math.round(y+Math.sin(a)*radius);
     if(o.free(px,py)&&wild.every(w=>Math.hypot(px-w.homeX,py-w.homeY)>23)){p={x:px,y:py};break}
    }
    if(p)break;
   }
   if(!p)continue;
   const s=species[type],w={...p,homeX:p.x,homeY:p.y,id:i,type,z:0,mode:'rest',age:0,
    dir:i%2?1:-1,variant:i%3,rng:seed('fauna-v794-'+i)||1,route:null,routeCount:0,travel:0};
   w.wait=range(w,...s.wait);w.phase=range(w,0,TAU);wild.push(w);
  }
 }
 // Quadratic paths are sampled in world units, including their control bend;
 // invalid curves fall back to a straight validated path. No teleporting.
 function makePath(w,tx,ty,free,bend=1){
  const start=ground(w.x,w.y),end=ground(tx,ty),d=dist(start,end);
  if(d<5)return null;
  const mx=(start.x+end.x)/2,my=(start.y+end.y)/2,offset=range(w,-.34,.34)*d*bend;
  const cx=mx-(end.y-start.y)/d*offset,cy=my+(end.x-start.x)/d*offset;
  const count=Math.max(5,Math.ceil(d/5)),pts=[{...start,s:0}];let total=0;
  for(let i=1;i<=count;i++){
   const t=i/count,u=1-t,x=u*u*start.x+2*u*t*cx+t*t*end.x,y=u*u*start.y+2*u*t*cy+t*t*end.y;
   if(!free(x,y))return null;const last=pts[pts.length-1];total+=Math.hypot(x-last.x,y-last.y);pts.push({x,y,s:total});
  }
  return {pts,total,pos:0,index:1,target:end};
 }
 function routeTo(w,x,y,free){return makePath(w,x,y,free)||makePath(w,x,y,free,0)}
 function plan(w,o,away=false){
  const s=species[w.type],home=ground(w.homeX,w.homeY),angle=Math.atan2(w.y-o.player.y,w.x-o.player.x);
  for(let i=0;i<18;i++){
   const a=away?angle+range(w,-1.0,1.0):range(w,0,TAU),r=away?range(w,25,s.radius*.85):range(w,18,s.radius);
   const x=(away?w.x:home.x)+Math.cos(a)*r,y=(away?w.y:home.y)+Math.sin(a)*r;
   if(Math.hypot(x-home.x,y-home.y)>s.radius||dist(w,{x,y})<12)continue;
   if(away&&Math.hypot(x-o.player.x,y-o.player.y)<Math.hypot(w.x-o.player.x,w.y-o.player.y)+6)continue;
   const path=routeTo(w,x,y,o.free);if(path)return path;
  }
  return null;
 }
 function begin(w,route,mode,speed){
  if(!route)return false;w.route=route;w.routeCount++;w.mode=mode;w.age=0;w.speed=speed;return true;
 }
 function rest(w){w.route=null;w.mode='rest';w.age=0;w.wait=range(w,...species[w.type].wait)}
 function movePath(w,dt,free){
  const p=w.route;if(!p)return true;
  p.pos=Math.min(p.total,p.pos+w.speed*dt);
  while(p.index<p.pts.length-1&&p.pts[p.index].s<p.pos)p.index++;
  const a=p.pts[p.index-1],b=p.pts[p.index],q=clamp((p.pos-a.s)/Math.max(.001,b.s-a.s)),x=lerp(a.x,b.x,q),y=lerp(a.y,b.y,q);
  if(!free(x,y)){w.route=null;return true}
  const dx=x-w.x;if(Math.abs(dx)>.05)w.dir=dx>0?1:-1;
  w.travel+=Math.hypot(dx,y-w.y);w.x=x;w.y=y;return p.pos>=p.total;
 }
 function reversePath(w){
  const p=w.escape;if(!p)return null;
  // Only the travelled portion is reversed; it was already walked safely.
  const pts=[{x:w.x,y:w.y,s:0}];let total=0;
  for(let i=Math.min(p.index-1,p.pts.length-2);i>=0;i--){
   const a=pts[pts.length-1],b=p.pts[i],d=dist(a,b);if(d<.01)continue;
   total+=d;pts.push({x:b.x,y:b.y,s:total});
  }
  return total>0?{pts,total,pos:0,index:1,target:pts[pts.length-1]}:null;
 }
 function update(dt,o){
  if(o.scene!==scene)reset(o.scene);spawn(o);if(!o.enabled)return;dt=clamp(dt,0,.05);clock+=dt;
  const night=o.sky==='night',winter=!!o.winter;
  for(const w of wild){
   if(!active(w,night,winter))continue;
   const s=species[w.type],d=dist(w,o.player),insect=s.lift>0&&w.type!=='bird';
   w.age+=dt;
   if(w.type==='bird'){
    if(w.mode==='rest'&&!night&&d<s.flee&&!o.fishing&&(!w.cooldown||clock>=w.cooldown)){
     const path=plan(w,o,true);w.escape=path;w.mode='takeoff';w.age=0;
     if(path){begin(w,path,'takeoff',path.total/1.15)}o.onBird?.(w);
    }
    if(w.mode==='takeoff'){
     if(w.route)movePath(w,dt,o.free);
     w.z=Math.max(1,s.lift*smooth(clamp(w.age/1.05)));
     if(w.age>=1.15){
      let path=reversePath(w);w.escape=null;
      if(path)begin(w,path,'return',path.total/3.5);else{w.route=null;w.mode='return';w.age=0}
     }
     continue;
    }
    if(w.mode==='return'){
     if(w.route)movePath(w,dt,o.free);
     w.z=s.lift*(1-smooth(clamp(w.age/3.5)));
     if(w.age>=3.5){rest(w);w.cooldown=clock+3;w.z=0}
     continue;
    }
    if(night){w.route=null;w.mode='rest';w.z=0;continue}
   }
   if((w.type==='rabbit'||w.type==='squirrel'||insect)&&d<s.flee&&!o.fishing&&w.mode!=='flee'&&(!w.cooldown||clock>=w.cooldown)){
    const p=plan(w,o,true);
    if(p){begin(w,p,'flee',range(w,...s.speed)*1.85);w.cooldown=clock+3.2}else w.cooldown=clock+1;
   }
   if(w.mode==='rest'&&w.age>=w.wait){
    const path=plan(w,o);
    if(!begin(w,path,'roam',range(w,...s.speed)*(winter?.8:1))){w.age=0;w.wait=range(w,1,2.5)}
   }
   if(w.route){
    const finished=movePath(w,dt,o.free);
    if(insect)w.z=lerp(w.z,s.lift+Math.sin(clock*4+w.phase)*4,clamp(dt*6));
    else if(w.type==='rabbit'||w.type==='squirrel')w.z=Math.max(0,Math.sin(w.travel*(w.type==='rabbit'?.22:.36)))*(w.mode==='flee'?8:4);
    else w.z=0;
    if(finished)rest(w);
   }else w.z=lerp(w.z,insect?(w.type==='firefly'?s.lift:3):0,clamp(dt*4));
  }
 }
 // Hand-authored pixel silhouettes, rasterized to a cached 40x36 atlas frame.
 // Scanline polygons and ellipses keep edges crisp at arbitrary camera zoom.
 function wildlifeSprite(type,frame,night=false,variant=0){
  const f=frame%(type==='bird'?6:4),v=variant%3,key=type+':'+f+':'+Number(night)+':'+v;
  if(sheets.has(key))return sheets.get(key);
  const c=document.createElement('canvas');c.width=40;c.height=36;const g=c.getContext('2d');
  const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  function oval(cx,cy,rx,ry,color){
   for(let y=Math.ceil(cy-ry);y<=Math.floor(cy+ry);y++){const dx=rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2)),l=Math.ceil(cx-dx),rr=Math.floor(cx+dx);r(l,y,rr-l+1,1,color)}
  }
  function poly(points,col){
   const ys=points.map(p=>p[1]);
   for(let y=Math.min(...ys);y<Math.max(...ys);y++){const scan=y+.5,xs=[];
    for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];if((a[1]<=scan&&b[1]>scan)||(b[1]<=scan&&a[1]>scan))xs.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]))}
    xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2){const x=Math.ceil(xs[i]),w=Math.floor(xs[i+1])-x+1;if(w>0)r(x,y,w,1,col)}
   }
  }
  if(type==='bird'){
   const palettes=[['#33434e','#787e87','#a6b2bd','#d3c3a6'],['#514038','#925e42','#c79265','#e5b88e'],['#304b49','#527b68','#86ab7d','#dce0a8']],p=palettes[v];
   poly([[3,21],[14,17],[18,22],[9,26],[3,25]],p[0]);oval(19,22,12,8,p[0]);oval(18,21,10,6,p[1]);oval(22,25,8,4,p[3]);
   oval(29,15,6,7,p[0]);oval(29,14,5,5,p[1]);r(31,11,2,2,p[2]);r(31,14,2,2,'#18252d');r(32,14,1,1,'#fff3db');
   poly([[34,16],[39,19],[34,20]],'#d49b4d');
   if(f===0||f>=4){oval(17,20,7,5,p[0]);oval(17,19,5,3,p[2]);r(13,21,7,1,p[1]);const a=f===4?13:f===5?21:16,b=f===4?26:f===5?19:24;r(a,29,2,4,'#876244');r(b,29,2,f>=4?3:4,'#876244');r(a-1,32,5,1,'#73523c');r(b, f>=4?31:32,4,1,'#73523c')}
   else{const wing=f===1?[[12,21],[7,3],[17,5],[24,16],[23,23]]:f===2?[[12,22],[4,10],[15,9],[24,19],[23,24]]:[[12,21],[7,29],[11,35],[23,26],[24,18]];
    poly(wing,p[0]);poly(wing.map(([x,y])=>[Math.round(18+(x-18)*.72),Math.round(20+(y-20)*.72)]),p[1]);r(15,20,6,2,p[2])}
  }else if(type==='butterfly'){
   const p=[['#452c37','#e5843f','#ffc27d','#ffe6b0'],['#303953','#427fc4','#80d8e8','#d3f9ff'],['#4d2d50','#b85c9c','#ed9ccd','#ffe0e9']][v],w=[5,12,18,12][f];
   for(const side of [-1,1]){
    const pt=(x,y)=>[20+side*Math.round(x*w/18),y];
    poly([[1,14],[6,4],[14,2],[18,6],[17,16],[11,19],[14,24],[11,31],[5,29],[1,22]].map(([x,y])=>pt(x,y)),p[0]);
    poly([[3,14],[8,6],[14,5],[16,8],[14,15],[8,18],[11,23],[9,27],[5,26],[3,21]].map(([x,y])=>pt(x,y)),p[1]);
    poly([[5,13],[10,7],[14,8],[12,13],[8,16]].map(([x,y])=>pt(x,y)),p[2]);
    const a=pt(12,9),b=pt(8,23);oval(a[0],a[1],Math.max(1,Math.round(w/7)),2,p[3]);oval(b[0],b[1],Math.max(1,Math.round(w/9)),2,p[2]);
    const q=pt(16,11);r(q[0],q[1],1,2,p[3]);
   }
   r(19,11,3,15,p[0]);r(20,13,1,8,'#8b6768');r(18,8,1,4,p[0]);r(22,8,1,4,p[0]);r(17,7,2,1,p[0]);r(22,7,2,1,p[0]);
  }else if(type==='bee'){
   const y=[4,8,11,8][f];g.globalAlpha=.78;oval(16,y+5,8,4,'#a4d2e0');oval(23,y+4,7,4,'#def7f4');g.globalAlpha=1;
   oval(20,21,13,8,'#453329');oval(18,19,11,6,'#cf8e31');oval(16,17,6,2,'#ffe0a0');r(15,14,3,13,'#46352c');r(22,15,3,12,'#514034');oval(29,19,5,5,'#4b382e');r(30,18,2,2,'#1c2d39');r(31,18,1,1,'#edf1d8');r(29,12,1,4,'#574132');r(33,13,1,3,'#574132');r(12,26,2,3,'#5d4432');r(21,27,2,3,'#5d4432');
  }else if(type==='dragonfly'){
   const p=['#238781','#417bab','#6b9d4d'][v],y=[3,8,12,8][f];
   g.globalAlpha=.8;poly([[18,16],[2,y],[2,y+4],[10,y+10],[20,19]],'#b0e8e6');poly([[22,16],[38,y],[38,y+4],[30,y+10],[20,19]],'#d0edda');
   poly([[18,19],[4,30-y/2],[4,33-y/2],[14,25],[20,21]],'#8dc7c8');poly([[22,19],[36,30-y/2],[36,33-y/2],[26,25],[20,21]],'#a0d6d5');g.globalAlpha=1;
   r(18,10,4,20,'#294449');r(19,12,2,16,p);for(let i=14;i<29;i+=4)r(19,i,2,1,'#bce1af');oval(20,11,5,4,'#304c52');r(16,9,3,3,'#75cbcb');r(22,9,3,3,'#99e1d5');
  }else if(type==='rabbit'){
   const p=[['#55483e','#a58b70','#dfc4a0'],['#6b6267','#a39fa1','#eee3dc'],['#684a35','#c09268','#f1d2a3']][v],hop=f===1||f===3;
   const stretch=hop?2:0,hy=hop?2:0;
   oval(9-stretch,23+hy,5,5,p[2]);oval(18,24+hy,12+stretch,9-hy,p[0]);oval(18,23+hy,10+stretch,7-hy,p[1]);oval(22,27+hy,7,5-hy,p[2]);oval(29+stretch,19+hy,7,7,p[0]);oval(29+stretch,18+hy,6,5,p[1]);
   const ear=hop?3:0;
   poly([[25+stretch,14+hy],[21-ear,5+hy],[22-ear,1+hy],[26-ear,3+hy],[29+stretch,13+hy]],p[0]);poly([[26+stretch,12+hy],[24-ear,5+hy],[25-ear,4+hy],[27+stretch,11+hy]],'#d09b92');poly([[29+stretch,13+hy],[29-ear,3+hy],[32-ear,1+hy],[34-ear,4+hy],[33+stretch,14+hy]],p[0]);poly([[30+stretch,12+hy],[30-ear,5+hy],[32-ear,4+hy],[32+stretch,12+hy]],'#d09b92');
   r(31+stretch,17+hy,2,2,'#252833');r(32+stretch,17+hy,1,1,'#fff1df');r(35+stretch,21+hy,2,1,'#b87e79');r(32+stretch,23+hy,Math.min(5,7-stretch),1,p[2]);
   oval(hop?9:15,hop?28:31,hop?8:6,hop?2:3,p[0]);oval(hop?33:26,hop?29:31,hop?5:4,2,p[2]);r(15,24+hy,4,1,p[2]);
  }else if(type==='squirrel'){
   const p=[['#633b2e','#aa6641','#d79251','#f0c69b'],['#473d3b','#81716b','#b8a59a','#e8d6c2'],['#5a382e','#a34f36','#d58652','#edb98e']][v];
   const gait=f===1||f===3,tailY=gait?18:14,hy=gait?3:0;
   oval(9,tailY,8,12,p[0]);oval(10,tailY-2,6,10,p[1]);oval(10,tailY-5,4,7,p[2]);poly([[8,tailY-11],[14,tailY-9],[18,tailY-1],[17,tailY+10],[10,tailY+16],[7,tailY+14],[13,tailY+6]],p[1]);r(7,tailY-6,2,6,p[3]);
   oval(22,24+hy,10+(gait?3:0),9-hy,p[0]);oval(22,23+hy,8+(gait?3:0),7-hy,p[1]);oval(26,26+hy,5,6-hy,p[3]);oval(30,15+hy,7,7,p[0]);oval(30,16+hy,5,5,p[2]);poly([[25,12+hy],[25-(gait?2:0),4+hy],[30,8+hy],[30,13+hy]],p[0]);poly([[31,11+hy],[34,5+hy],[35,12+hy]],p[0]);r(32,14+hy,2,2,'#202830');r(33,14+hy,1,1,'#fff1d9');r(36,18+hy,2,1,p[0]);oval(gait?15:21,31,gait?7:5,2,p[0]);oval(gait?34:28,30,gait?5:4,2,p[2]);
  }else if(type==='firefly'){
   const pulse=[.52,.8,1,.8][f];g.globalAlpha=.7;oval(13,14,6,4,'#9cb8a8');oval(25,14,6,4,'#b7c6ad');g.globalAlpha=1;oval(20,19,5,9,'#34413c');oval(20,24,4,5,'#b7b95f');g.globalAlpha=pulse;oval(20,25,3,4,'#f8ee92');r(19,25,3,2,'#fffbc4');g.globalAlpha=1;oval(20,12,4,4,'#49594b');r(17,7,1,4,'#6b7953');r(23,7,1,4,'#6b7953');
  }
  sheets.set(key,c);return c;
 }
 function drawWild(c,w,quality,night,winter,light){
  if(!active(w,night,winter))return;
  const s=species[w.type],bird=w.type==='bird',fire=w.type==='firefly',grounded=w.type==='rabbit'||w.type==='squirrel';
  const size=s.size,frame=bird?(w.mode==='takeoff'||w.mode==='return'?1+Math.floor(clock*14+w.id)%3:w.route?4+Math.floor(w.travel/3)%2:0):
   grounded?(w.route?Math.floor(w.travel/4)%4:0):Math.floor(clock*(w.type==='bee'?19:w.type==='dragonfly'?16:w.route?10:2)+w.phase)%4;
  const art=wildlifeSprite(w.type,frame,night,w.variant);
  c.save();c.imageSmoothingEnabled=false;
  if(quality!=='eco'&&!fire){c.globalAlpha=clamp(.27-w.z*.003,.06,.27);c.fillStyle='#263743';c.beginPath();c.ellipse(w.x+2,w.y,grounded?10:bird?8:4,grounded?3:2.5,0,0,TAU);c.fill()}
  if(fire&&quality!=='eco'){
   const pulse=.55+.45*Math.sin(clock*2.5+w.phase),x=w.x,y=w.y-w.z-5;
   const glow=c.createRadialGradient(x,y,0,x,y,13);glow.addColorStop(0,'rgba(255,240,139,'+(.37*pulse)+')');glow.addColorStop(1,'rgba(255,240,139,0)');c.globalAlpha=1;c.fillStyle=glow;c.fillRect(x-13,y-13,26,26);
  }
  c.globalAlpha=fire?1:clamp((night?.76:1)+(light?.exposure||0)*.27,.53,1);c.translate(Math.round(w.x),Math.round(w.y-w.z));c.scale(w.dir,1);c.drawImage(art,-size/2,-size*.85,size,size*36/40);c.restore();
 }
 function diagnostics(){return {scene,clock,wildlife:wild.map(w=>({id:w.id,x:w.x,y:w.y,z:w.z,type:w.type,mode:w.mode,homeX:w.homeX,homeY:w.homeY,routeCount:w.routeCount,travel:w.travel,target:w.route?.target??null})),activityAtlas:!!residentArt,wildSprites:sheets.size}}
 return {prepare,reset,celebrate,roleVisual,drawActivity,update,wildlife:()=>wild,visibleWildlife:(night,winter)=>wild.filter(w=>active(w,night,winter)),drawWild,wildlifeSprite,diagnostics};
})();
