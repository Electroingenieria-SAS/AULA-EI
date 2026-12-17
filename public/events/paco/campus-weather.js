// Native campus artwork coordinates. Collision and quest coordinates stay in world space.
const CampusWeather=(()=>{
 const W=1448,H=1086,TAU=Math.PI*2;
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Bogota',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
 function period(date){
  const [h,m]=clock.format(date).split(':').map(Number),minute=h*60+m;
  return minute<420||minute>=1050?'night':minute<540?'dawn':minute<900?'day':'sunset';
 }
 const palette={
  dawn:{low:[.56,.55,.87],high:[1.19,.96,.98],sky:'#ffbea7',power:.53,light:.46},
  day:{low:[.89,.96,1],high:[1.02,1.01,.99],sky:'#ffedac',power:.16,light:.14},
  sunset:{low:[.62,.37,.67],high:[1.31,.81,.55],sky:'#ff9b48',power:.52,light:.71},
  night:{low:[.23,.29,.48],high:[.57,.71,.96],sky:'#89caff',power:.13,light:1}
 };
 const lamps=[[617,241],[843,241],[340,462],[1119,462],[548,655],[900,655],[613,875],[837,875]];
 const sconces=[[195,773],[325,773],[664,520],[783,520],[1124,249],[1208,249]];
 const trees=[[600,64],[851,65],[725,191],[231,409],[117,469],[1299,400],[1356,544],[1168,605],[510,897],[944,897]];
 const gardens=[...trees.map(([x,y])=>[x,y+82]),[540,751],[907,751],[556,378],[882,378],[390,819],[1075,898],[1264,785]];
 const glass=[[164,195,221,229],[270,243,386,260],[984,155,1061,194],[1273,155,1351,194],[984,226,1062,263],[1274,233,1350,261],[1142,249,1193,295],[694,523,756,580],[235,799,290,840],[577,496,603,544],[847,496,873,544],[103,759,151,819],[366,759,416,819]];
 const strings=[[138,171,206,183],[203,182,317,126],[329,128,440,174],[439,174,515,178],[976,134,1091,146],[1091,146,1170,109],[1170,109,1254,144],[1254,144,1370,135],[514,452,652,493],[653,493,724,483],[724,483,798,494],[798,494,929,449],[83,715,164,716],[166,716,261,651],[262,651,356,714],[356,714,432,718],[637,934,720,901],[721,901,809,934],[661,222,773,171],[679,179,750,141],[701,242,783,203]];
 const flakes=Array.from({length:340},(_,i)=>[i*113.57%W,i*73.43%H,1+i%3,i*1.615]);
 const drifts=[[257,333,48],[401,334,59],[625,608,40],[825,608,37],[1087,329,51],[1224,330,57],[130,858,58],[380,891,64],[577,822,58],[865,823,65],[519,1059,78],[918,1059,75],[1140,904,54],[1019,850,33],[800,74,49],[462,605,51],[966,605,57]];
 const sockets=[];
 for(const [x,y,r,b] of strings){
  const n=Math.round(Math.hypot(r-x,b-y)/16);
  for(let i=0;i<n;i++)sockets.push([Math.round(x+(r-x)*i/n),Math.round(y+(b-y)*i/n+4*Math.sin(i*Math.PI/n))]);
 }
 const pond=new Path2D('M1001 849 L1002 833 L1014 826 L1034 816 L1056 796 L1094 796 L1109 802 L1146 799 L1168 781 L1207 781 L1229 801 L1211 824 L1228 838 L1221 861 L1172 886 L1137 884 L1127 869 L1100 869 L1087 885 L1055 874 L1045 854 L1029 849 L1011 856 Z M1248 751 L1268 730 L1296 717 L1335 728 L1298 744 L1272 763 Z');
 // Trace the two blossoms and connected pads as one contour so overlapping
 // shapes cannot punch holes in each other with the even-odd fill rule.
 const surfaceMask=new Path2D('M1033 829 Q1036 820 1051 820 L1050 811 Q1065 798 1077 815 L1076 823 Q1092 808 1102 826 Q1117 837 1093 843 Q1087 856 1065 849 Q1058 845 1064 835 Q1040 841 1033 829Z');
 surfaceMask.rect(990,700,376,202);
 for(const [x,y,rx,ry] of [[1155,867,15,8],[1200,847,14,9]]){
  surfaceMask.moveTo(x+rx,y);surfaceMask.ellipse(x,y,rx,ry,0,0,TAU);
 }
 // Bind glints to existing warm bulbs, never to dark roofs or white snow.
 function findBulbs(d){
  const bulbs=[];
  for(const [x,y] of sockets){
   let best=0,point;
   for(let v=y-5;v<=y+5;v++)for(let u=x-5;u<=x+5;u++){
    const i=4*(v*W+u),r=d[i],g=d[i+1],b=d[i+2];
    if(r<216||g<154||b>g-35)continue;
    const score=r+g-b-3*((x-u)**2+(y-v)**2);
    if(score>best){point=[u,v];best=score}
   }
   if(point)bulbs.push(point);
  }
  return bulbs;
 }
 function surface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
 }
 function halo(c,x,y,rx,ry,color,opacity){
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(.38,color+'81');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.globalAlpha=opacity;c.fillRect(-1,-1,2,2);c.restore();
 }
 const sparkle=surface(64,64);
 halo(sparkle.getContext('2d'),32,32,32,32,'#ffb843',1);
 const sunVectors={dawn:[.85,.43],day:[.26,.29],sunset:[-.96,.45],night:[.27,.38]};
 function direction({sky},x,y){
  const [dx,dy]=sunVectors[sky];
  if(sky!=='night')return [dx,dy];
  let u=dx,v=dy,total=1;
  for(const [lx,ly] of lamps){
   const a=(x*W/1408-lx)/146,b=(y*H/1056-ly-78)/146;
   const w=7*Math.max(0,1-a*a-b*b)**2;
   u+=w*a*1.7;v+=w*b*1.1;total+=w;
  }
  return [u/total,v/total];
 }
 // Local lanterns and sky tint affect sprites independently of the baked plate.
 function lightSample(sky,winter,x,y){
  const u=x*W/1408,v=y*H/1056,night=sky==='night';
  let near=0,dx=0;
  for(const [lx,ly] of [...lamps,...sconces]){
   const r=Math.hypot((u-lx)/135,(v-ly-60)/145),w=Math.max(0,1-r)**2;
   near+=w;dx+=w*(lx-u);
  }
  const exposure=Math.max(-.42,Math.min(.44,(night?-.38:sky==='day'?.14:-.14)+near*(night?.95:.40)));
  const warmth=Math.min(.95,near*(night?1.18:.58)+(sky==='dawn'||sky==='sunset'?.44:.15));
  const color=near>.18?'#ffdf99':night?(winter?'#bddcff':'#91bcfa'):sky==='sunset'?'#ffbc83':sky==='dawn'?'#ffe2bb':'#fff5d7';
  return {exposure,warmth:night?Math.max(.12,warmth):warmth,direction:Math.max(-1,Math.min(1,near>.08?dx/near/135:sky==='sunset'?1:-1)),color};
 }
 function blendHex(a,b,t){const aa=parseInt(a.slice(1),16),bb=parseInt(b.slice(1),16);return '#'+[16,8,0].map(n=>Math.round(((aa>>n)&255)*(1-t)+((bb>>n)&255)*t).toString(16).padStart(2,'0')).join('')}
 function lightAt(frame,x,y){
  const next=lightSample(frame.sky,frame.winter,x,y);
  if(!frame.previous||frame.mix>=1)return next;
  const prev=lightSample(frame.previous.sky,frame.previous.winter,x,y),t=frame.mix;
  return {exposure:prev.exposure+(next.exposure-prev.exposure)*t,warmth:prev.warmth+(next.warmth-prev.warmth)*t,direction:prev.direction+(next.direction-prev.direction)*t,color:blendHex(prev.color,next.color,t)};
 }
 // Reuse the authored silhouettes and foot lines at world resolution. Bake
 // the complete shadow pass only when the campus plate changes.
 function exteriorShade(c,sky,winter,regions){
  const layer=surface(W,H),g=layer.getContext('2d');
  g.scale(W/1408,H/1056);
  const [dx,dy]=sunVectors[sky],ink=winter?'#243973':'#0f1636';
  const density=winter?.32:sky==='night'?.38:.46;
  const trace=o=>{
   g.beginPath();g.moveTo(...o.points[0]);
   for(let i=1;i<o.points.length;i++)g.lineTo(...o.points[i]);
   g.closePath();g.fill();
  };
  g.fillStyle=ink;
  for(const o of regions){
   const {id,depth:y,minX,maxX}=o,x=(minX+maxX)/2,w=(maxX-minX)/2;
   const canopy=id.endsWith('_copa'),building=/^(taller|oficinas|centro_misiones|biblioteca)$/.test(id);
   if(!canopy)halo(g,x,y,w*1.19+6,Math.min(23,7+w*.22),ink,.52);
   if(sky==='night'&&id.startsWith('farol_'))continue;
   if(!building&&!/^(arbol_|farol_|banca_|bandera)/.test(id))continue;
   const k=building?.24:canopy||id.startsWith('arbol_')?.65:1;
   for(const shift of [-.045,0,.045]){
    g.save();g.globalAlpha=density*(shift===0?.49:.28);
    g.translate(0,y);g.transform(1,0,-(dx+shift)*k,-(dy+shift)*k,0,0);g.translate(0,-y);
    trace(o);g.restore();
   }
  }
  g.globalCompositeOperation='destination-out';
  for(const o of regions)trace(o);
  c.drawImage(layer,0,0);layer.width=layer.height=1;
 }
 // Reflect the graded north bank and bridge in narrow wave bands.
 function reflection(c,t,frame){
  const {sky,art,winter}=frame;
  c.save();
  for(let j=0;j<111;j+=3){
   const wave=Math.sin(j*.31+t*2.4)+.56*Math.sin(j*.8-t*1.7);
   const offset=wave*(1+j*.057);
   c.globalAlpha=(winter?.51:.46)*(1-j/111)*(.83+.17*Math.cos(j*.21+t*1.8));
   c.drawImage(art,988,779-j*1.08,268,3,988+offset,780+j,268,3);
  }
  halo(c,1188,789,76,35,'#06122d',.58);
  c.globalCompositeOperation='screen';
  const cx=sky==='sunset'?1185:sky==='dawn'?1050:1126;
  c.fillStyle=winter?'#deefff':palette[sky].sky;
  for(let i=0;i<30;i++){
   const a=t*1.8+i*5.3;
   c.globalAlpha=(sky==='day'?.30:.48)*(.5+.5*Math.cos(a));
   c.fillRect(Math.round(cx+Math.sin(i*13)*25+5*Math.sin(a)),798+i*3,5+i%9,1);
  }
  // Water-only highlights: the existing pond and lily masks remain authoritative.
  for(let i=0;i<22;i++){
   const y=790+i*4.3,x=cx+Math.sin(i*2.399)*48+Math.sin(t*1.7+i)*6;
   const width=9+i%7*3,light=(.5+.5*Math.sin(t*1.4+i*1.9))**2;
   c.globalAlpha=(sky==='night'?.30:.38)*light*(1-i/27);
   c.drawImage(sparkle,x-width,y-2,width*2,4);
  }
  c.restore();
 }
 function bake(art,sky,winter,regions){
  const p=palette[sky],night=sky==='night',west=sky==='sunset';
  const layer=surface(W,H),c=layer.getContext('2d');
  c.drawImage(art,0,0,W,H);
  const pixels=c.getImageData(0,0,W,H),d=pixels.data;
  const bulbs=winter?findBulbs(d):[];
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){
   const sun=west?x/W:1-x/W;
   const lum=(d[i]*.25+d[i+1]*.6+d[i+2]*.15)/255;
   const mix=Math.min(1,lum*.76+sun*.24);
   for(let k=0;k<3;k++)d[i+k]=d[i+k]*(p.low[k]+mix*(p.high[k]-p.low[k]))+(night?5+k*3:2);
  }
  // Restore luminous glass without painting over window bars or door frames.
  for(const [l,t,r,b] of glass)for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const i=(y*W+x)*4,v=d[i+2],lit=winter?d[i]>d[i+2]*.59&&d[i+1]>64:v>d[i]*1.43&&v>69;
   if(!lit)continue;
   const s=p.light*(winter ? .90:night ? .86:west ? .69:.27);
   const a=Math.min(1,(winter?d[i+1]:v)/135);
   d[i]=d[i]*(1-s)+255*s;d[i+1]=d[i+1]*(1-s)+(108+a*115)*s;d[i+2]=v*(1-s)+(27+a*94)*s;
  }
  c.putImageData(pixels,0,0);
  exteriorShade(c,sky,winter,regions);
  // The light pool is clipped by the same authored silhouettes as shadows:
  // pavement glows while roofs and canopies remain solid, in either season.
  const pools=surface(W,H),pc=pools.getContext('2d');
  for(const [x,y] of lamps){
   const strength=night?.53:west||sky==='dawn'?.32:.13;
   halo(pc,x,y+98,night?114:85,night?57:42,'#ffd297',strength);
   halo(pc,x,y+98,40,20,'#fff0bc',strength*.58);
  }
  pc.globalCompositeOperation='destination-out';pc.globalAlpha=1;
  pc.save();pc.scale(W/1408,H/1056);
  for(const o of regions){
   if(!o.points?.length)continue;
   pc.beginPath();pc.moveTo(...o.points[0]);for(let i=1;i<o.points.length;i++)pc.lineTo(...o.points[i]);pc.closePath();pc.fill();
  }
  pc.restore();
  c.globalCompositeOperation='screen';c.globalAlpha=1;c.drawImage(pools,0,0);pools.width=pools.height=1;
  halo(c,west?W:0,west?270:45,1040,830,p.sky,p.power);
  if(!night){
   c.save();if(west){c.translate(W,0);c.scale(-1,1)}
   for(const [x,w] of [[-410,103],[-266,39],[-179,142],[288,62],[397,20],[769,94]]){
    const g=c.createLinearGradient(x,0,x+590,826);
    g.addColorStop(0,p.sky+'cc');g.addColorStop(1,p.sky+'00');
    c.fillStyle=g;c.globalAlpha=p.power*(sky==='day'?.70:.66);c.beginPath();c.moveTo(x,0);c.lineTo(x+w,0);c.lineTo(x+w*2+785,980);c.lineTo(x+692,980);c.fill();
   }
   c.restore();
  }
  for(const [x,y] of lamps){
   halo(c,x,y+105,winter?38:17,36,'#ffdda1',p.light*(winter?.46:.34));
   halo(c,x,y+95,96,45,'#ffb14b',p.light*(night ? .56:.72));
   halo(c,x,y,75,85,'#ffb04f',p.light*(night ? .72:.89));
   halo(c,x,y,17,19,'#ffea8d',p.light);
  }
  for(const [x,y] of sconces)halo(c,x,y,52,61,'#ffac48',p.light);
  for(const [l,t,r,b] of glass)halo(c,(l+r)/2,(t+b)/2,69,54,'#ffb74b',p.light*.43);
  for(const [x,y] of [[256,851],[724,594],[1167,309],[322,308]])halo(c,x,y,96,66,'#ffbc5e',p.light*.6);
  if(winter){
   halo(c,725,96,78,78,'#ffc348',.84);
   for(const [x,y] of bulbs)halo(c,x,y,19,18,'#ffad3f',.32+p.light*.41);
  }
  halo(c,1309,727,97,85,'#65dfff',night ? .43:.16);
  return {art:layer,bulbs};
 }
 function water(c,t,night,eco,frame){
  c.save();c.clip(pond);
  // Lily pads and the stone remain in front of the moving school.
  c.clip(surfaceMask,'evenodd');
  if(!eco)reflection(c,t,frame);
  CampusNature.swim(c,t,eco);
  c.fillStyle=night?'#9ef5ff':'#ecffff';
  for(let i=0;i<(eco?21:62);i++){
   const a=t*2+i*4.1;
   c.globalAlpha=.09+.48*Math.sin(a)**4;
   c.fillRect(Math.round(1008+i*83%330+Math.sin(a*.56)*5),Math.round(735+i*39.1%150),3+i%9,1+i%2);
  }
  c.restore();
  c.save();c.fillStyle='#e8ffff';
  for(let i=0;i<20;i++){
   const h=(i*27+t*126)%65;
   c.globalAlpha=.35+.29*Math.sin(i*4+t*3);
   c.fillRect(Math.round(1312+i*19%30-h*.09),654+Math.round(h),1+i%3,4+i%12);
  }
  for(let i=0;i<(eco?8:26);i++){
   const p=(t*1.6+i*.619)%1;
   c.globalAlpha=1-p;c.fillRect(Math.round(1315+(i%2?1:-1)*p*(11+i%20)),Math.round(723-12*Math.sin(p*Math.PI)+14*p),3,3);
  }
  c.restore();
 }
 const mound=surface(96,22);
 const snow=mound.getContext('2d');
 for(let x=0;x<96;x+=2){
  const h=Math.max(1,Math.round(Math.sin(x*Math.PI/96)*(13+3*Math.sin(x*.31)+3*Math.cos(x*.16))));
  snow.fillStyle='#7394bd';snow.fillRect(x,22-h,2,h);
  snow.fillStyle='#c5e6ff';snow.fillRect(x,21-h,2,Math.max(1,h-2));
  snow.fillStyle='#fffefa';snow.fillRect(x,21-h,2,Math.max(1,h*.58));
 }
 function accumulation(c,elapsed,night){
  c.save();c.globalAlpha=night ? .67:.95;
  drifts.forEach(([x,y,w],i)=>{
   const s=Math.min(1,.16+elapsed/(42+i%6*7)),h=Math.round((9+i%4*3)*s),width=Math.round(w*Math.sqrt(s));
   c.drawImage(mound,x-Math.round(width/2),y-h,width,h);
  });
  c.restore();
 }
 function air(c,t,eco,reduced,frame){
  if(reduced)return;
  c.save();c.scale(1408/W,1056/H);
  // Small pools of fireflies follow the same gust as the leaves. Keep them
  // near the flower beds and away from the centre of the walking lanes.
  if(!eco&&(frame.sky==='dawn'||frame.sky==='sunset')){
   c.save();c.globalCompositeOperation='screen';
   const from=frame.sky==='dawn'?0:W,side=frame.sky==='dawn'?1:-1;
   for(let i=0;i<3;i++){
    const x=from+side*(90+i*115),y=15+i*18,dx=side*(260+i*50);
    const g=c.createLinearGradient(x,y,x+dx,y+430);
    g.addColorStop(0,'#ffe0a84a');g.addColorStop(.45,'#ffc67b29');g.addColorStop(1,'#ffc67b00');
    c.fillStyle=g;c.globalAlpha=.54+.08*Math.sin(t*.31+i);
    c.beginPath();c.moveTo(x-19,y);c.lineTo(x+19,y);c.lineTo(x+dx+75,y+430);c.lineTo(x+dx-75,y+430);c.closePath();c.fill();
   }
   c.restore();
  }
  if(frame.sky==='night'&&!frame.winter){
   c.save();c.globalCompositeOperation='screen';
   for(const [x,y] of gardens){
    const wind=CampusNature.gust(x,y,t);
    for(let i=0;i<(eco?2:5);i++){
     const a=t*(.69+i*.09)+i*13.8+x*.07;
     const u=Math.round(x+38*Math.sin(a)+wind*12),v=Math.round(y-13+18*Math.cos(a*1.47+y));
     const pulse=.08+.92*(.5+.5*Math.sin(a*2.75+i))**3;
     if(!eco){c.globalAlpha=pulse*.65;c.drawImage(sparkle,u-8,v-8,18,18)}
     c.globalAlpha=pulse;c.fillStyle='#fff798';c.fillRect(u,v,2,2);
    }
   }
   c.restore();
  }
  if(frame.winter){
   c.fillStyle='#f4fbff';
   for(let i=0;i<(eco?104:flakes.length);i++){
    const [a,b,s,p]=flakes[i];
    const x=Math.round((a+W+Math.sin(p+t*.89)*17+t*(8+s*3)+CampusNature.gust(a,b,t)*s*9)%W),y=Math.round((b+t*(17+s*12))%H);
    c.globalAlpha=.34+s*.18;c.fillRect(x,y,s,s);
    if(s===3){c.fillRect(x-1,y+1,5,1);c.fillRect(x+1,y-1,1,5);if(!eco){c.globalAlpha=.14;c.drawImage(sparkle,x-5,y-5,12,12)}}
   }
  }else if(frame.sky==='dawn'||frame.sky==='sunset'){
   for(let i=0;i<(eco?12:45);i++){
    const [x,y]=trees[i%trees.length],a=t*.68+i*13;
    c.globalAlpha=.16+.68*Math.sin(a)**4;c.fillStyle='#ffec8d';
    c.fillRect(Math.round(x+68*Math.cos(a)+i%23),Math.round(y+86+32*Math.sin(a*1.7)),3,3);
   }
  }
  c.restore();
 }
 function ground(c,t,eco,reduced,frame,impact,step=null,view=null){
  const {art,bulbs,sky,winter,seconds}=frame,night=sky==='night';
  c.save();c.scale(1408/W,1056/H);
  water(c,t,night,eco,frame);
  if(!reduced)CampusNature.breeze(c,art,trees,t,impact,eco,winter,frame.source,step?{...step,x:step.x*W/1408,y:step.y*H/1056}:null,view?{x:view.x*W/1408,y:view.y*H/1056,w:view.w*W/1408,h:view.h*H/1056}:null);
  if(winter)accumulation(c,reduced?72:seconds,night);
  c.globalCompositeOperation='screen';
  const power=palette[sky].light;
  for(const [x,y] of lamps){
   c.globalAlpha=power*(.68+.13*Math.sin(t*2.1+x));c.drawImage(sparkle,x-29,y-29,58,58);
  }
  if(night){
   for(const [x,y] of lamps){
    const breath=.5+.5*Math.sin(t*1.7+x*.13);
    c.globalAlpha=.085+.16*breath;
    c.drawImage(sparkle,x-72,y+64,144,64);
   }
   for(const [l,top,r,b] of glass){
    c.globalAlpha=.07+.17*(.5+.5*Math.cos(t*1.35+l));
    c.drawImage(sparkle,l-15,top-10,r-l+30,b-top+20);
   }
  }
  if(winter){
   for(let i=0;i<bulbs.length;i++){
    const [x,y]=bulbs[i];
    c.globalAlpha=.5+.46*Math.sin(t*1.95+i*.39)**2;
    c.fillStyle=i%4?'#fffac2':'#ffce79';c.fillRect(x-1,y-1,3,3);
    if(!eco)c.drawImage(sparkle,x-9,y-9,18,18);
   }
   c.globalAlpha=.63+.22*Math.sin(t*1.85);c.drawImage(sparkle,668,39,114,114);
  }
  c.restore();
 }
 let current,minute=-1,autoSky,elapsed=0,blendPlate=null;const baked=new Map();
 function frame(images,festive,dt,skyChoice,seasonChoice,regions=[],reduce=false){
  const now=Date.now(),m=Math.floor(now/60000);
  if(m!==minute){autoSky=period(new Date(now));minute=m}
  const sky=skyChoice==='auto'?autoSky:skyChoice;
  const winter=seasonChoice==='auto'?festive:seasonChoice==='winter';
  if(!current||current.sky!==sky||current.winter!==winter){
   if(current?.winter!==winter)elapsed=0;
   const source=winter?images.winter:images.art;
   const key=sky+':'+winter;let cached=baked.get(key);if(!cached){cached=bake(source,sky,winter,regions);baked.set(key,cached);if(baked.size>3)baked.delete(baked.keys().next().value)}
   const previous=current?{sky:current.sky,winter:current.winter,art:current.baseArt||current.art}:null;
   current={sky,winter,art:cached.art,baseArt:cached.art,bulbs:cached.bulbs,source,seconds:elapsed,previous:reduce?null:previous,mix:previous&&!reduce?0:1};
  }
  if(winter)elapsed=Math.min(90,elapsed+dt);
  current.seconds=elapsed;
  if(current.previous&&!reduce){current.mix=Math.min(1,current.mix+Math.max(0,dt)/.85);if(current.mix<1){if(!blendPlate)blendPlate=surface(W,H);const b=blendPlate.getContext('2d');b.globalAlpha=1;b.drawImage(current.previous.art,0,0);b.globalAlpha=current.mix;b.drawImage(current.baseArt,0,0);b.globalAlpha=1;current.art=blendPlate}else{current.art=current.baseArt;current.previous=null}}else{current.mix=1;current.art=current.baseArt;current.previous=null}
  return current;
 }
 // Fishing, weather and school use native artwork pixels (1448 × 1086).
 // Game positions are 1408 × 1056. Convert before testing either path.
 const waterProbe=surface(1,1).getContext('2d'),sx=1408/W,sy=1056/H;
 function openNative(x,y){return waterProbe.isPointInPath(pond,x,y)&&waterProbe.isPointInPath(surfaceMask,x,y,'evenodd')}
 function waterAt(x,y){return openNative(x/sx,y/sy)}
 function clearWater(x,y,r=13){
  if(!waterAt(x,y))return false;
  for(let k=0;k<16;k++){const a=k*TAU/16;if(!waterAt(x+Math.cos(a)*r,y+Math.sin(a)*r))return false}
  return true;
 }
 // One central pool, never the cascade, shore or lily pads. Maximize
 // clearance while staying near the centre of the existing main basin.
 let central;
 function centralFishingPoint(){
  if(central!==undefined)return central;
  let best=null,score=-Infinity;
  for(let y=814;y<=854;y+=2)for(let x=1106;x<=1190;x+=2){
   const wx=x*sx,wy=y*sy;if(!clearWater(wx,wy,18))continue;
   let clearance=18;for(const r of [22,26,30,34]){if(!clearWater(wx,wy,r))break;clearance=r}
   const merit=clearance-Math.hypot(x-1141,y-833)*.16;
   if(merit>score){score=merit;best={x:wx,y:wy,clearance}}
  }
  central=best;return central;
 }
 function fishingPoint(x,y){const p=centralFishingPoint();return p&&Math.hypot(p.x-x,p.y-y)<=160?{...p}:null}
 function clipWater(c){c.scale(sx,sy);c.clip(pond);c.clip(surfaceMask,'evenodd');c.scale(1/sx,1/sy)}
 function nativeToWorld(x,y){return {x:x*sx,y:y*sy}}
 return {frame,ground,air,period,direction,lightAt,waterAt,clearWater,fishingPoint,centralFishingPoint,clipWater,nativeToWorld};
})();
