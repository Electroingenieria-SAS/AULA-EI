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
  night:{low:[.16,.23,.49],high:[.38,.55,.84],sky:'#89caff',power:.13,light:1}
 };
 const lamps=[[617,241],[843,241],[340,462],[1119,462],[548,655],[900,655],[613,875],[837,875]];
 const sconces=[[195,773],[325,773],[664,520],[783,520],[1124,249],[1208,249]];
 const trees=[[600,64],[851,65],[725,191],[231,409],[117,469],[1299,400],[1356,544],[1168,605],[510,897],[944,897]];
 const glass=[[164,195,221,229],[270,243,386,260],[984,155,1061,194],[1273,155,1351,194],[984,226,1062,263],[1274,233,1350,261],[1142,249,1193,295],[694,523,756,580],[235,799,290,840],[577,496,603,544],[847,496,873,544],[103,759,151,819],[366,759,416,819]];
 const strings=[[138,171,206,183],[203,182,317,126],[329,128,440,174],[439,174,515,178],[976,134,1091,146],[1091,146,1170,109],[1170,109,1254,144],[1254,144,1370,135],[514,452,652,493],[653,493,724,483],[724,483,798,494],[798,494,929,449],[83,715,164,716],[166,716,261,651],[262,651,356,714],[356,714,432,718],[637,934,720,901],[721,901,809,934],[661,222,773,171],[679,179,750,141],[701,242,783,203]];
 const flakes=Array.from({length:340},(_,i)=>[i*113.57%W,i*73.43%H,1+i%3,i*1.615]);
 const drifts=[[257,333,48],[401,334,59],[625,608,40],[825,608,37],[1087,329,51],[1224,330,57],[130,858,58],[380,891,64],[577,822,58],[865,823,65],[519,1059,78],[918,1059,75],[1140,904,54],[1019,850,33],[800,74,49],[462,605,51],[966,605,57]];
 const bulbs=[];
 for(const [x,y,r,b] of strings){
  const n=Math.round(Math.hypot(r-x,b-y)/16);
  for(let i=0;i<n;i++)bulbs.push([Math.round(x+(r-x)*i/n),Math.round(y+(b-y)*i/n+4*Math.sin(i*Math.PI/n))]);
 }
 const pond=new Path2D('M1004 844 L1035 806 L1110 803 L1144 792 L1170 788 L1226 805 L1211 825 L1226 862 L1172 886 L1117 869 L1070 881 Z M1248 751 L1268 730 L1296 717 L1335 728 L1298 744 L1272 763 Z');
  const surfaceMask=new Path2D();
  surfaceMask.rect(990,700,376,202);
  for(const [x,y,rx,ry] of [[1066,829,31,15],[1080,847,16,9],[1153,867,15,9],[1200,848,18,11]]){
   surfaceMask.moveTo(x+rx,y);surfaceMask.ellipse(x,y,rx,ry,0,0,TAU);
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
 // The color transform is baked only on weather changes, never on every animation frame.
 function bake(art,sky,winter){
  const p=palette[sky],night=sky==='night',west=sky==='sunset';
  const layer=surface(W,H),c=layer.getContext('2d');
  c.drawImage(art,0,0,W,H);
  const pixels=c.getImageData(0,0,W,H),d=pixels.data;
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
  c.globalCompositeOperation='screen';
  halo(c,west?W:0,west?270:45,1040,830,p.sky,p.power);
  if(!night){
   c.save();if(west){c.translate(W,0);c.scale(-1,1)}
   for(const [x,w] of [[-410,103],[-266,39],[-179,142],[288,62],[397,20],[769,94]]){
    const g=c.createLinearGradient(x,0,x+590,826);
    g.addColorStop(0,p.sky+'cc');g.addColorStop(1,p.sky+'00');
    c.fillStyle=g;c.globalAlpha=p.power*.44;c.beginPath();c.moveTo(x,0);c.lineTo(x+w,0);c.lineTo(x+w*2+785,980);c.lineTo(x+692,980);c.fill();
   }
   c.restore();
  }
  for(const [x,y] of lamps){
   halo(c,x,y+95,96,45,'#ffb14b',p.light*.72);
   halo(c,x,y,75,85,'#ffb04f',p.light*.89);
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
  return layer;
 }
 function water(c,t,night,eco){
  c.save();c.clip(pond);
  // Lily pads and the stone remain in front of the moving school.
  c.clip(surfaceMask,'evenodd');
  for(let i=0;i<4;i++){
   const a=t*(.5+i*.08)+i*1.73,rx=[43,21,24,13][i],ry=[18,13,12,7][i];
   const x=[1130,1186,1091,1150][i]+rx*Math.cos(a),y=[831,823,859,853][i]+ry*Math.sin(a);
   c.save();c.translate(Math.round(x),Math.round(y));c.rotate(Math.atan2(ry*Math.cos(a),-rx*Math.sin(a)));c.scale(1.22,1.22);
   c.globalAlpha=.44;c.fillStyle='#062740';c.fillRect(-9,1,19,5);
   c.globalAlpha=.9;c.fillStyle=i%2?'#ff9640':'#f8f4d5';
   const tail=Math.round(2*Math.sin(t*7+i));
   c.fillRect(-12,tail-3,3,6);c.fillRect(-9,tail-1,5,3);c.fillRect(-6,-2,13,4);c.fillRect(-2,-3,7,6);
   c.fillStyle=i%2?'#fff3c2':'#ed6c29';c.fillRect(1,-2,3,4);c.fillRect(-5,-1,2,2);
   c.fillStyle='#183849';c.fillRect(5,-2,1,1);c.restore();
  }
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
 // Each tuft pivots from the branch, leaving the trunk and the collision contour fixed.
 const branches=trees.flatMap(([x,y],tree)=>[[-30,1],[1,-23],[29,11],[-7,22]].map(([dx,dy],j)=>{
  const a=x+dx,b=y+dy;
  const path=new Path2D();
  for(const [u,v,r] of [[-10,0,11],[0,-7,13],[12,0,10],[0,6,11]]){
   path.moveTo(a+u+r,b+v);path.arc(a+u,b+v,r,0,TAU);
  }
  return {x:a,y:b,path,tree,phase:j*.78+x*.013};
 }));
 function breeze(c,art,t,impact,eco,winter){
  for(const b of branches){
   if((eco&&b.y%2===0)||(winter&&b.tree===2))continue;
   const wind=Math.sin(t*1.7+b.phase)+.63*Math.sin(t*3+b.phase*2);
   const shift=Math.round(wind*1.9+(b.tree===3?impact:0));
   c.save();c.translate(shift,Math.round(.6*wind));c.clip(b.path);
   c.drawImage(art,b.x-24,b.y-24,48,48,b.x-24,b.y-24,48,48);c.restore();
  }
  for(let i=0;i<(eco?10:27);i++){
   const [x,y]=trees[i%trees.length],p=(i*.381+t*(.14+i%3*.024))%1;
   c.save();c.translate(Math.round(x+Math.sin(i*3)*42+76*p+11*Math.sin(p*10+i)),Math.round(y+14+124*p+6*Math.cos(i+p*15)));
   c.rotate(i+p*7);c.globalAlpha=.93*Math.sin(p*Math.PI);
   c.fillStyle=winter?'#e4f7ff':[4,6].includes(i%trees.length)?'#ff92bc':i%2?'#d0c341':'#83b732';
   c.fillRect(-3,-1,7,3);c.fillStyle='#fff6bc';c.fillRect(-2,-2,4,1);c.restore();
  }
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
  if(frame.winter){
   c.fillStyle='#f4fbff';
   for(let i=0;i<(eco?104:flakes.length);i++){
    const [a,b,s,p]=flakes[i];
    const x=Math.round((a+W+Math.sin(p+t*.89)*17+t*(8+s*3))%W),y=Math.round((b+t*(17+s*12))%H);
    c.globalAlpha=.34+s*.18;c.fillRect(x,y,s,s);
    if(s===3){c.fillRect(x-1,y+1,5,1);c.fillRect(x+1,y-1,1,5)}
   }
  }else if(frame.sky!=='day'){
   for(let i=0;i<(eco?12:45);i++){
    const [x,y]=trees[i%trees.length],a=t*.68+i*13;
    c.globalAlpha=.16+.68*Math.sin(a)**4;c.fillStyle='#ffec8d';
    c.fillRect(Math.round(x+68*Math.cos(a)+i%23),Math.round(y+86+32*Math.sin(a*1.7)),3,3);
   }
  }
  c.restore();
 }
 function ground(c,t,eco,reduced,frame,impact){
  const {art,sky,winter,seconds}=frame,night=sky==='night';
  c.save();c.scale(1408/W,1056/H);
  water(c,t,night,eco);
  if(!reduced)breeze(c,art,t,impact,eco,winter);
  if(winter)accumulation(c,reduced?72:seconds,night);
  c.globalCompositeOperation='screen';
  const power=palette[sky].light;
  for(const [x,y] of lamps){
   c.globalAlpha=power*(.68+.13*Math.sin(t*2.1+x));c.drawImage(sparkle,x-29,y-29,58,58);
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
 let current,minute=-1,autoSky,elapsed=0;
 function frame(images,festive,dt,skyChoice,seasonChoice){
  const now=Date.now(),m=Math.floor(now/60000);
  if(m!==minute){autoSky=period(new Date(now));minute=m}
  const sky=skyChoice==='auto'?autoSky:skyChoice;
  const winter=seasonChoice==='auto'?festive:seasonChoice==='winter';
  if(!current||current.sky!==sky||current.winter!==winter){
   if(current?.winter!==winter)elapsed=0;
   const art=bake(winter?images.winter:images.art,sky,winter);
   current={sky,winter,art,seconds:elapsed};
  }
  if(winter)elapsed=Math.min(90,elapsed+dt);
  current.seconds=elapsed;
  return current;
 }
 return {frame,ground,air,period};
})();
