/* Canvas world lighting. Scene profiles are expressed in the same units as map art. */
const PacoLighting = (() => {
 const presets={
  eco:{density:1,long:1920,short:1080,particles:0},
  auto:{density:1.6,long:2560,short:1440,particles:30},
  ultra:{density:8,long:7680,short:4320,particles:64},
  hd:{density:2,long:3840,short:2160,particles:64}
 };
 const profiles={
  hub:{
   ambient:'#191b3c',shade:.19,grade:'#f7c99a',floor:[105,196,1303,953],
   windows:[[83,115,42,409,431],[1325,115,42,-409,431],[702,39,40,0,546]],
   lamps:[[539,99,98],[868,99,98],[70,489,121],[1339,489,121],
    [256,282,92],[476,282,92],[1052,282,92],[704,511,175],
    [115,733,121],[1295,733,121],[555,907,76],[852,907,76]],
  },
  office1:{
   ambient:'#25324a',shade:.13,grade:'#ffe3ae',floor:[60,300,1350,944],
   windows:[[1092,128,77,-403,562],[1175,123,38,-365,538]],
   lamps:[[197,181,119],[518,181,119],[560,151,96],[748,151,96],[480,611,130],[857,611,130],[521,826,105],[813,826,105]]
  },
  office2:{
   ambient:'#192f47',shade:.15,grade:'#b2dfed',floor:[68,230,1338,1002],
   windows:[[61,162,44,277,311],[1342,160,44,-270,313],[65,653,42,223,280]],
   lamps:[[511,116,118],[705,116,106],[892,116,112],[585,379,120],[823,379,120],[34,568,116],[1376,568,116]]
  },
  office3:{
   ambient:'#292139',shade:.19,grade:'#ffc391',floor:[68,230,1338,1002],
   windows:[[67,152,70,395,476],[67,417,54,352,415],[67,674,48,298,306],[961,138,40,252,308]],
   lamps:[[514,116,106],[705,116,94],[892,116,108],[585,386,131],[823,386,131],[34,568,116],[1376,568,116]]
  },
  workshop:{
   ambient:'#122745',shade:.18,grade:'#cfaf94',
   windows:[[324,94,57,138,515],[1081,92,57,-125,515]],
   lamps:[[231,59,137],[524,57,119],[883,57,119],[1176,57,137],[279,264,120],[277,485,106],[1124,265,120],[1132,485,114],[595,934,83],[812,934,83]],
   floor:[86,233,1324,923]
  },
  warehouse:{
   ambient:'#142746',shade:.21,grade:'#aabcce',
   windows:[[380,69,50,-164,574],[704,65,51,79,560],[1020,68,50,165,574]],
   lamps:[[116,115,131],[536,117,116],[872,117,116],[1290,115,131],[525,918,107],[884,918,107]],
   floor:[108,263,1300,970]
  },
  library:{
   heritage:true,ambient:'#291c32',shade:.23,grade:'#e9b77c',
   windows:[[396,101,40,179,520],[703,76,82,235,660],[1012,106,41,172,510]],
   lamps:[[589,266,105],[826,266,105],[583,749,112],[826,749,112],[225,753,118],[1152,757,118],[150,222,112],[1192,222,112],[330,551,118]],
   // Light strips are positioned at the new wooden treads, not floating above PACO.
   stairs:[[1285,435],[1289,418],[1292,401],[1295,384],[1298,367],[1301,350],[1304,333],[1307,316],[1310,299],[1313,282],[1314,265]],
   floor:[56,233,1296,884]
  },
  library2:{
   heritage:true,ambient:'#302238',shade:.23,grade:'#e9b77c',
   windows:[[284,79,46,153,531],[704,82,48,172,554],[1124,82,46,112,497]],
   lamps:[[472,241,128],[944,241,128],[472,638,120],[943,638,120],[433,796,113],[208,778,136],[655,660,118]],
   floor:[77,257,1331,1000]
  }
 };
 // Material properties are intentionally calibrated in world space, not display pixels.
 const materials={
  wood:{roughness:.64,reflection:.62,ambientBounce:'#ffc88f',tint:'#fff0cd'},
  concrete:{roughness:.86,reflection:.42,ambientBounce:'#b8d6ee',tint:'#e6f2ff'},
  tile:{roughness:.28,reflection:.75,ambientBounce:'#b9dcee',tint:'#fff4dc'},
  hall:{roughness:.38,reflection:.69,ambientBounce:'#edba95',tint:'#ffe8b9'}
 };
 const materialFor=name=>materials[name.startsWith('library')?'wood':name==='workshop'||name==='warehouse'?'concrete':name==='hub'?'hall':'tile'];
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
 const TAU=Math.PI*2;
 const fract=n=>n-Math.floor(n);
 const random=n=>fract(Math.sin(n*127.1+78.233)*43758.5453);
 const radiance=(stops,size=128)=>{
  const sprite=document.createElement('canvas');sprite.width=sprite.height=size;
  const c=sprite.getContext('2d'),r=size/2,g=c.createRadialGradient(r,r,0,r,r,r);
  for(const [offset,color] of stops)g.addColorStop(offset,color);
  c.fillStyle=g;c.fillRect(0,0,size,size);
  return sprite;
 };
 let glow,contact;
 function sprites(){
  glow??=radiance([[0,'#fff7d9'],[.11,'#ffd78499'],[.4,'#eea54238'],[1,'#eaa04200']]);
  contact??=radiance([[0,'#111326c4'],[.32,'#11132696'],[.69,'#11132635'],[1,'#11132600']],64);
 }
 function targetSize(w,h,dpr,quality,hardware=8){
  const p=presets[quality],long=Math.max(w,h),short=Math.min(w,h);
  const requested=quality==='ultra'?Math.max(dpr,7680/long):quality==='eco'?1:quality==='hd'?Math.max(1,dpr,1920/long):hardware<6?1:Math.max(dpr,Math.min(p.density,1920/long));
  // Keep the largest canvas within a UHD pixel budget, including ultrawide and portrait.
  const density=Math.min(requested,p.density,p.long/long,p.short/short);
  return [Math.max(1,Math.round(w*density)),Math.max(1,Math.round(h*density))];
 }
 function path(c,points){
  c.beginPath();c.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();
 }
 function insidePolygon(x,y,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [ax,ay]=points[i],[bx,by]=points[j];
   if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
  }
  return inside;
 }
 function pool(c,x,y,rx,ry,opacity){
  c.globalAlpha=opacity;c.drawImage(contact,x-rx,y-ry,rx*2,ry*2);
 }
 function makeLayer(w,h,draw,density=.5){
  const layer=document.createElement('canvas');
  layer.width=Math.ceil(w*density);layer.height=Math.ceil(h*density);
  const c=layer.getContext('2d');c.scale(density,density);draw(c);
  return layer;
 }
 // Blend light vectors instead of snapping the shadow at a lamp's midpoint.
 function direction(p,frame,x,y){
  if(frame)return CampusWeather.direction(frame,x,y);
  let dx=0,dy=0,total=0;
  for(const [lx,ly,,shift,length] of p.windows){
   const w=1/(1+((x-lx)/340)**2+((y-ly)/620)**2);
   dx+=w*Math.tanh(shift/length+(x-lx)/680)*.79;
   dy+=w*.43;total+=w;
  }
  for(const [lx,ly,r] of p.lamps){
   const u=(x-lx)/r,v=(y-ly-52)/r,w=3*Math.max(0,1-(u*u+v*v)/3)**2;
   dx+=u*w*.89;dy+=v*w*.56;total+=w;
  }
  return total>0?[dx/total,dy/total]:[0,.35];
 }
 // Floor-only glints, baked once. Broken highlights follow the grain on wood.
 function floorLight(c,p){
  for(const [x,y,r] of p.lamps){
   c.globalAlpha=.36;c.drawImage(glow,x-r*.68,y+42,r*1.36,r*.67);
   c.globalAlpha=.29;c.drawImage(glow,x-r*.15,y+43,r*.3,r*1.12);
  }
  for(const [x,y,half,shift,length] of p.windows){
   c.save();c.translate(x+shift*.87,y+length*.87);
   c.transform(1,0,shift/length,1,0,0);
   const g=c.createLinearGradient(0,-128,0,128);
   g.addColorStop(0,p.grade+'00');g.addColorStop(.53,'#fff5dc');g.addColorStop(1,p.grade+'00');
   c.fillStyle=g;
   for(let j=-126;j<126;j+=3){
    c.globalAlpha=(p.heritage?.115:.16)*(.48+.52*random(j+155));
    for(let i=-1;i<=1;i++)c.fillRect((i-.45)*half*.62,j,half*.55,p.heritage?2:3);
   }
   c.restore();
  }
 }
 function setup(name,map,regions,art){
  const p=profiles[name];
  if(!p)return null;
  sprites();
  const material=materialFor(name);
  const [l,t,r,b]=p.floor,layerDensity=p.heritage?1.5:.5;
  // Floor mask is cached with the authored occluders; no per-frame full-canvas readback.
  const floorMask=new Path2D();floorMask.rect(l,t,r-l,b-t);
  const ground=makeLayer(map.width,map.height,c=>{
   c.beginPath();c.rect(l,t,r-l,b-t);c.clip();
   floorLight(c,p);
   c.fillStyle='#12172f';
   for(const o of map.collisions.filter(o=>o.kind==='furniture')){
    const left=Math.min(...o.points.map(v=>v[0])),right=Math.max(...o.points.map(v=>v[0]));
    const width=right-left,x=(left+right)/2,y=o.depth;
    const [dx,dy]=direction(p,null,x,y),reach=Math.min(85,25+width*.32);
    for(const factor of [1,.86,.7,.52,.36]){
     const u=dx*reach*factor,v=dy*reach*factor;
     c.globalAlpha=.064;
     path(c,[[left,y-3],[right,y-3],[right+u+3,y+v],[left+u-3,y+v]]);
     c.fill();
    }
    pool(c,x,y,width*.69+5,19,.46);
    pool(c,x,y,width*.56+2,6,.65);
   }
   // Occluder silhouettes also mask floor shadows from the upright surfaces.
   c.globalAlpha=1;c.globalCompositeOperation='destination-out';
   for(const o of regions){path(c,o.points);c.fill()}
  },layerDensity);
  const bounce=makeLayer(map.width,map.height,c=>{
   c.clip(floorMask);
   for(const [x,y,radius] of p.lamps){
    const g=c.createRadialGradient(x,y+radius*.62,0,x,y+radius*.62,radius*1.48);
    g.addColorStop(0,material.ambientBounce+'a0');g.addColorStop(.48,material.ambientBounce+'49');g.addColorStop(1,material.ambientBounce+'00');
    c.globalAlpha=.88;c.fillStyle=g;c.fillRect(x-radius*1.5,y-radius,radius*3,radius*3.2);
   }
   for(const [x,y,half,dx,length] of p.windows){
    const end=x+dx*.83,yy=y+length*.83;
    c.save();c.translate(end,yy);c.scale(1,.36+material.roughness*.13);
    const g=c.createRadialGradient(0,0,0,0,0,half*3.6);
    g.addColorStop(0,material.ambientBounce+'b0');g.addColorStop(.4,material.ambientBounce+'58');g.addColorStop(1,material.ambientBounce+'00');
    c.globalAlpha=.86;c.fillStyle=g;c.fillRect(-half*4,-half*4,half*8,half*8);c.restore();
   }
   c.globalAlpha=1;c.globalCompositeOperation='destination-out';
   for(const o of regions){path(c,o.points);c.fill()}
  },layerDensity);
  const beams=makeLayer(map.width,map.height,c=>{
   c.filter=p.heritage?"none":"blur(1.8px)";
   for(const [x,y,half,drift,length] of p.windows){
    for(const [offset,width,opacity] of (p.heritage?[[-.72,.13,.36],[-.35,.19,.43],[.08,.16,.36],[.48,.18,.38],[.8,.10,.26],[0,1,.12]]:[[-.47,.34,.35],[.44,.34,.30],[0,1,.15]])){
     const a=x+half*offset,span=half*width,end=a+drift;
     const g=c.createLinearGradient(a,y,end,y+length);
     g.addColorStop(0,'#fff2c9');g.addColorStop(.28,'#ffd795ac');g.addColorStop(.72,'#ffc67f60');g.addColorStop(1,'#ffc67f00');
     c.globalAlpha=opacity;c.fillStyle=g;
     path(c,[[a-span,y],[a+span,y],[end+span*2.95,y+length],[end-span*2.25,y+length]]);
     c.fill();
    }
   }
  },layerDensity);
  const windowLight=makeLayer(map.width,map.height,c=>{
   for(const [x,y,span,dx,length] of p.windows){
    c.globalAlpha=.4;c.drawImage(glow,x-span*1.5,y-56,span*3,160);
    c.save();c.translate(x+dx*.65,y+length*.72);c.transform(1,.18,.49,1,0,0);
    c.globalAlpha=p.heritage?.38:.24;c.drawImage(glow,-span*2.8,-34,span*5.6,105);
    if(p.heritage){
     // Leaded window projection: separate warm panes, with shadow gaps between them.
     const q=c.createLinearGradient(0,-45,0,85);q.addColorStop(0,'#ffe9ba00');q.addColorStop(.3,'#ffe7b36e');q.addColorStop(.75,'#ffd68c3d');q.addColorStop(1,'#ffd68c00');
     c.fillStyle=q;c.globalAlpha=.35;for(let k=-2;k<=2;k++)c.fillRect(k*span*.78-span*.30,-42,span*.60,125);
    }
    c.restore();
   }
  },layerDensity);
  // A cool ambient shadow field with broad warm light pools creates a
  // readable tonal separation before the direct highlights are composited.
  const cinematicShade=makeLayer(map.width,map.height,c=>{
   const g=c.createLinearGradient(0,0,0,map.height);
   g.addColorStop(0,p.ambient+'20');g.addColorStop(.42,p.ambient+'43');g.addColorStop(1,p.ambient+'37');
   c.fillStyle=g;c.fillRect(0,0,map.width,map.height);
   c.globalCompositeOperation='destination-out';
   for(const [x,y,radius] of p.lamps){
    const r=radius*1.9,light=c.createRadialGradient(x,y+48,0,x,y+48,r);
    light.addColorStop(0,'#ffffffff');light.addColorStop(.36,'#ffffffb0');light.addColorStop(1,'#ffffff00');
    c.fillStyle=light;c.fillRect(x-r,y+48-r,r*2,r*2);
   }
   for(const [x,y,half,dx,length] of p.windows){
    const end=x+dx,lengthY=y+length;
    const shaft=c.createLinearGradient(x,y,end,lengthY);
    shaft.addColorStop(0,'#ffffffec');shaft.addColorStop(.65,'#ffffffaa');shaft.addColorStop(1,'#ffffff00');
    c.fillStyle=shaft;path(c,[[x-half*1.2,y],[x+half*1.2,y],[end+half*3.4,lengthY],[end-half*3.4,lengthY]]);c.fill();
   }
  },.5);
  const color=makeLayer(map.width,map.height,c=>{
   c.fillStyle=p.ambient;c.globalAlpha=p.shade;c.fillRect(0,0,map.width,map.height);
   c.globalCompositeOperation='destination-out';
   for(const [x,y,span,dx,length] of p.windows){
    c.globalAlpha=.88;c.drawImage(glow,x+dx*.32-span*5,y-80,span*10,length+220);
   }
   for(const [x,y,radius] of p.lamps){
    c.globalAlpha=.76;c.drawImage(glow,x-radius*1.35,y-radius*.6,radius*2.7,radius*2);
   }
  },layerDensity);
  const dust=Array.from({length:p.heritage?128:64},(_,i)=>({
   window:p.windows[i%p.windows.length],phase:random(i+1),spread:random(i+71)-.5,z:i%3,speed:.025+random(i+141)*.04
  }));
  // Add sub-world-unit detail only to low-contrast, warm wood pixels. The base map
  // remains authoritative: no furniture, rail silhouettes or collision coordinates change.
  let woodSamples;
  function woodDetail(c,w,h,density){
   if(!woodSamples){
    const sampler=document.createElement('canvas');sampler.width=w;sampler.height=h;
    const sc=sampler.getContext('2d',{willReadFrequently:true});sc.imageSmoothingEnabled=false;sc.drawImage(art,0,0,w,h);
    const pixels=sc.getImageData(0,0,w,h).data;woodSamples=[];
    for(let y=3;y<h-3;y+=3)for(let x=3;x<w-3;x+=4){
     const at=(y*w+x)*4,red=pixels[at],green=pixels[at+1],blue=pixels[at+2];
     if(red<55||red>225||red-green<13||green-blue<9||red-green>100)continue;
     const edge=Math.max(...[-8,8,-2*w*4,2*w*4].map(o=>Math.abs(red-pixels[at+o])+Math.abs(green-pixels[at+o+1])+Math.abs(blue-pixels[at+o+2])));
     if(edge>30||random(x+y*w)>.46)continue;
     woodSamples.push([x,y,random(at),random(at+19)]);
    }
   }
   c.save();c.globalCompositeOperation='source-over';
   for(const [x,y,a,b] of woodSamples){c.fillStyle=a>.55?'#ffe6af':'#352019';c.globalAlpha=.035+b*.055;const xx=Math.round((x+a)*density)/density,yy=Math.round((y+b)*density)/density;c.fillRect(xx,yy,.7+a*2.2,1/density);}
   c.restore();
  }
  function bake(quality){
   const cinema=quality!=='eco',density=p.heritage?(quality==='hd'||quality==='ultra'?3:cinema?2:1):1;
   const plate=document.createElement('canvas');plate.width=p.heritage?map.width*density:art.width;plate.height=p.heritage?map.height*density:art.height;
   const c=plate.getContext('2d'),w=map.width,h=map.height;c.scale(plate.width/w,plate.height/h);
   c.imageSmoothingEnabled=cinema;c.imageSmoothingQuality="high";c.drawImage(art,0,0,w,h);
   if(p.heritage&&cinema)woodDetail(c,w,h,density);
   c.imageSmoothingEnabled=true;c.drawImage(ground,0,0,w,h);
   if(cinema){
    c.globalCompositeOperation='multiply';c.fillStyle=p.grade;c.globalAlpha=p.heritage?.17:.11;c.fillRect(0,0,w,h);
    c.globalAlpha=1;c.drawImage(color,0,0,w,h);
    c.globalCompositeOperation='source-over';c.globalAlpha=.92;c.drawImage(cinematicShade,0,0,w,h);
    c.globalCompositeOperation='screen';c.globalAlpha=p.heritage?.92:.78;
    c.drawImage(beams,0,0,w,h);c.drawImage(windowLight,0,0,w,h);
    c.globalAlpha=.96;c.drawImage(bounce,0,0,w,h);
   }
   c.globalCompositeOperation='screen';
   c.globalAlpha=cinema?.58:.46;
   for(const [x,y,r] of p.lamps)c.drawImage(glow,x-r*.48,y-r*.41,r*.96,r*.82);
   return plate;
  }
  let cachedQuality,cachedPlate;
  function gloss(x,y){
   if(x<l||x>r||y<t||y>b)return 0;
   if(regions.some(o=>x>=o.minX&&x<=o.maxX&&y>=o.minY&&y<=o.maxY&&o.depth>=y&&o.points&&o.points.length>2&&insidePolygon(x,y,o.points)))return 0;
   if(name==='hub'&&Math.hypot(x-704,(y-540)*1.27)<247)return 0;
   if(name==='library2'&&x>490&&x<910)return 0;
   if(name==='library'&&Math.hypot(x-704,y-650)<124)return 0;
   // Wood, concrete and polished tile have distinct response to nearby light.
   let illumination=0;
   for(const [lx,ly,radius] of p.lamps)illumination=Math.max(illumination,Math.max(0,1-Math.hypot(x-lx,(y-ly-48)*1.25)/(radius*1.6)));
   for(const [lx,ly,half,shift,length] of p.windows){
    const f=(y-ly)/length;
    if(f>=0&&f<=1)illumination=Math.max(illumination,Math.max(0,1-Math.abs(x-lx-shift*f)/(half*(1+f*2.5)))*(1-f*.45));
   }
   const base=p.heritage?.095:name==='workshop'||name==='warehouse'?.038:.19;
   return Math.min(.43,base+illumination*(p.heritage?.15:name==='workshop'||name==='warehouse'?.055:.23));
  }
  return {p,dust,gloss,material,regions,plate(quality){const key=p.heritage?(quality==='ultra'?'hd':quality):(quality==='eco'?'eco':'auto');if(key!==cachedQuality){if(cachedPlate){cachedPlate.width=1;cachedPlate.height=1;}cachedPlate=bake(key);cachedQuality=key;}return cachedPlate;}};
 }
 // Smoothly blend all local lights. Return a bounded, testable sample rather
 // than applying a global screen overlay that washes out sprites.
 function sampleLight(layer,frame,x,y){
  if(frame&&typeof CampusWeather.lightAt==='function')return CampusWeather.lightAt(frame,x,y);
  if(!layer)return {exposure:0,warmth:0,direction:0,color:'#fff1d2'};
  const p=layer.p;
  let light=0,weighted=0;
  for(const [lx,ly,half,dx,length] of p.windows){
   const f=(y-ly)/length;
   if(f<0||f>1)continue;
   const w=clamp(1-Math.abs(x-lx-dx*f)/(half*(1+f*2.5)))*(1-f*.48);
   light+=w*.68;weighted+=w*.68*(lx-x);
  }
  for(const [lx,ly,r] of p.lamps){
   const d=Math.hypot(x-lx,(y-ly-48)*1.1)/(r*1.65);
   const w=clamp(1-d)**2*.86;
   light+=w;weighted+=w*(lx-x);
  }
  // A foot point beneath the silhouette of foreground furniture should not
  // receive full direct light; retain a smaller indirect contribution.
  const occluded=layer.regions?.some(o=>o.depth>=y&&x>=o.minX&&x<=o.maxX&&y>=o.minY&&y<=o.maxY&&insidePolygon(x,y,o.points));
  return {exposure:clamp(-.23+light*.54,-.23,.44)*(occluded?.55:1),warmth:clamp(light*.85)*(occluded?.42:1),direction:clamp(weighted/Math.max(light,1)/150,-1,1),color:layer.material?.tint||'#fff1d2'};
 }
 let actorLightCanvas;
 function paintActor(c,layer,frame,x,y,quality,paint){
  if(quality==='eco'||(!layer&&!frame)){paint(c);return}
  if(!actorVisible(c,x,y,180))return;
  const light=sampleLight(layer,frame,x,y);
  // Retain the approved sprite's resolution when the camera zooms in.
  // Bound the reusable scratch to 576 px per side (3x); no new canvas per actor.
  const transform=c.getTransform(),density=clamp(Math.ceil(Math.max(Math.hypot(transform.a,transform.b),Math.hypot(transform.c,transform.d))),1,quality==='auto'?2:3);
  const side=192,px=side*density,cx=96,fy=164;
  if(!actorLightCanvas)actorLightCanvas=document.createElement('canvas');
  if(actorLightCanvas.width!==px||actorLightCanvas.height!==px){actorLightCanvas.width=actorLightCanvas.height=px;}
  const a=actorLightCanvas.getContext('2d');
  a.setTransform(1,0,0,1,0,0);a.clearRect(0,0,px,px);
  a.save();a.scale(density,density);a.imageSmoothingEnabled=false;a.translate(cx-x,fy-y);paint(a);a.restore();
  a.save();a.scale(density,density);a.globalCompositeOperation='source-atop';
  if(light.exposure<0){a.globalAlpha=-light.exposure;a.fillStyle='#142742';a.fillRect(0,0,side,side);}
  if(light.exposure>0){a.globalAlpha=light.exposure*.64;a.fillStyle=light.color;a.fillRect(0,0,side,side);}
  const g=a.createLinearGradient(cx+light.direction*45,fy-110,cx-light.direction*24,fy+6);
  g.addColorStop(0,light.color+'d0');g.addColorStop(.52,light.color+'55');g.addColorStop(1,'#ffffff00');
  a.globalAlpha=light.warmth*.58;a.fillStyle=g;a.fillRect(0,0,side,side);
  // Subtle warm edge and cool bounced fill, alpha-clipped to the approved sprite.
  const edge=a.createLinearGradient(cx-43,fy-40,cx+43,fy-40),strength=Math.abs(light.direction);
  edge.addColorStop(0,light.direction<0?light.color+'9a':'#36557860');edge.addColorStop(.46,'#ffffff00');edge.addColorStop(.54,'#ffffff00');edge.addColorStop(1,light.direction>=0?light.color+'9a':'#36557860');
  a.globalAlpha=.11+.18*strength*light.warmth;a.fillStyle=edge;a.fillRect(0,0,side,side);a.restore();
  c.save();c.imageSmoothingEnabled=false;c.drawImage(actorLightCanvas,x-cx,y-fy,side,side);c.restore();
 }
 function underActors(c,layer,quality,time,player){
  if(!layer||quality==='eco')return;
  c.save();c.imageSmoothingEnabled=true;
  // Daylight shifts behind the actors while the furniture stays fixed.
  const sun=Math.sin(time*.36);
  if(layer.p.heritage)c.globalCompositeOperation='screen';

  for(let i=0;i<layer.p.windows.length;i++){
   const [x,y,half,shift,length]=layer.p.windows[i];
   const phase=time*(.47+i*.16)+i*1.9;
   c.globalAlpha=layer.p.heritage?.32+.05*Math.sin(phase*.36):.16+.06*Math.sin(phase);
   c.drawImage(glow,x-half,y-23,half*2,84);
   c.save();
   c.translate(x+shift*.45+sun*4,y+length*.45);
   c.rotate(-Math.atan2(shift,length));
   c.globalAlpha=.12+.062*Math.sin(phase+.4);
   c.drawImage(glow,-half,-length*.33,half*2,length*.66);
   c.restore();
   c.globalAlpha=.085+.05*Math.sin(phase+.4);
   c.drawImage(glow,x+shift*.73-half*1.25,y+length*.73,half*2.5,47);
  }
  for(let i=0;i<layer.p.lamps.length;i++){
   const [x,y,r]=layer.p.lamps[i],phase=time*(1.58+i*.13)+i*2.7;
   const near=player&&layer.p.heritage?Math.max(0,1-Math.hypot(player.x-x,player.y-y-48)/(r*1.7)):0;
   c.globalAlpha=.23+Math.sin(phase)*.066+near*.24;
   c.drawImage(glow,x-r*.42,y-r*.37,r*.84,r*.74);
  }
  if(layer.p.stairs){for(let i=0;i<layer.p.stairs.length;i++){const [x,y]=layer.p.stairs[i];c.globalAlpha=.15+.065*Math.sin(time*1.8+i*.48);c.drawImage(glow,x-11,y-5,22,11)}}
  c.restore();
 }
 // A single scratch canvas captures the current pose without advancing animation.
 let ink,mirror,fade;
 const side=192,foot=164;
 function silhouette(paint,x,y){
  if(!ink){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=side;
   ink=canvas.getContext('2d');ink.imageSmoothingEnabled=false;
   mirror=canvas.cloneNode().getContext('2d');
   fade=mirror.createLinearGradient(0,foot,0,foot-62);
   fade.addColorStop(0,'#fff');fade.addColorStop(.48,'#ffffff86');fade.addColorStop(1,'#ffffff00');
  }
  ink.clearRect(0,0,side,side);
  ink.save();ink.translate(side/2-x,foot-y);paint(ink);ink.restore();
 }
 function actorVisible(c,x,y,margin=180){const m=c.getTransform(),sx=m.a*x+m.c*y+m.e,sy=m.b*x+m.d*y+m.f,px=margin*(Math.abs(m.a)+Math.abs(m.c)),py=margin*(Math.abs(m.b)+Math.abs(m.d));return sx>=-px&&sx<=c.canvas.width+px&&sy>=-py&&sy<=c.canvas.height+py;}
 function actorShadow(c,layer,x,y,rx,ry,quality,frame,paint,regions=[]){
  if(!actorVisible(c,x,y,220))return;
  sprites();
  c.save();c.imageSmoothingEnabled=true;
  if(paint&&quality!=='eco'&&(layer||frame)){
   const m=c.getTransform(),sx=m.a*x+m.c*y+m.e,sy=m.b*x+m.d*y+m.f;
   const margin=220*Math.max(Math.abs(m.a)+Math.abs(m.c),Math.abs(m.b)+Math.abs(m.d));
   if(sx<-margin||sx>c.canvas.width+margin||sy<-margin||sy>c.canvas.height+margin){c.restore();return}
   const [dx,dy]=direction(layer?.p,frame,x,y);
   c.save();
   if(layer){
    const [l,t,r,b]=layer.p.floor;
    c.beginPath();c.rect(l,t,r-l,b-t);c.clip();
   }
   // Only the projected footprint is clipped against all raised scenery.
   for(const o of regions){
    if(o.maxX<x-155||o.minX>x+155||o.maxY<y-95||o.minY>y+95)continue;
    c.clip(o.inverse,'evenodd');
   }
   silhouette(paint,x,y);
   const gloss=layer?.gloss(x,y)||0;
   if(gloss){
    mirror.globalCompositeOperation='copy';mirror.drawImage(ink.canvas,0,0);
    mirror.globalCompositeOperation='destination-in';mirror.fillStyle=fade;mirror.fillRect(0,0,side,side);
    c.save();c.translate(x,y);c.scale(1,-(layer?.material?.reflection??.62));c.globalAlpha=gloss;
    // Reflections are slightly roughened without blurring the original art.
    if(layer?.material&&quality!=='eco')c.filter='blur('+(.15+layer.material.roughness*.65).toFixed(2)+'px)';
    c.drawImage(mirror.canvas,-side/2,-foot);c.restore();
   }
   ink.save();ink.globalCompositeOperation='source-in';
   ink.fillStyle=frame?.winter?'#253567':frame?.sky==='sunset'?'#391e40':'#0a122c';
   ink.fillRect(0,0,side,side);ink.restore();
   const alpha=frame?.winter?.32:frame?.sky==='night'?.44:layer?.28:.39;
   c.translate(x,y);
   for(const [spread,strength] of [[-.044,.23],[.044,.23],[0,.64]]){
    c.save();c.transform(1,0,-dx-spread,-dy-Math.abs(spread),0,0);
    c.globalAlpha=alpha*strength;c.drawImage(ink.canvas,-side/2,-foot);c.restore();
   }
   c.restore();
  }
  // Contact shadows must also respect foreground silhouettes, including eco.
  // Keep the darkest part close to the feet and soften the outer penumbra.
  c.save();
  for(const o of regions){
   if(o.maxX<x-rx*2||o.minX>x+rx*2||o.maxY<y-ry*2||o.minY>y+ry*2)continue;
   c.clip(o.inverse,'evenodd');
  }
  pool(c,x,y,rx*1.65,ry*1.8,.19);
  pool(c,x,y,rx*1.35,ry*1.45,.44);
  pool(c,x,y,rx*.87,ry*.79,.74);
  c.restore();
  c.restore();
 }
 function snowOutside(c,layer,quality,time){
  if(!layer||quality==='eco')return;
  c.save();c.fillStyle='#e8f5ff';
  for(const [x,y,half] of layer.p.windows){
   c.save();c.beginPath();
   c.ellipse(x,y+7,half*.55,21,0,Math.PI,TAU);
   c.lineTo(x+half*.55,y+37);c.lineTo(x-half*.55,y+37);c.closePath();c.clip();
   for(let i=0;i<7;i++){
    const drift=Math.sin(time*.7+i)*2;
    const px=x-half*.53+random(i+x)*half*1.06+drift;
    const f=fract(random(i+22+x)+time*(.22+i*.023));
    c.globalAlpha=Math.sin(f*Math.PI)*.64;
    c.fillRect(Math.round(px),Math.round(y-15+f*54),i%2?2:3,i%2?2:3);
   }
   c.restore();
  }
  c.restore();
 }
 function air(c,layer,quality,time,cameraX,cameraY,reduced){
  if(!layer||reduced)return;
  const count=layer.p.heritage?(quality==='hd'||quality==='ultra'?128:quality==='auto'?60:0):presets[quality].particles;
  c.save();c.fillStyle='#ffebbc';
  for(let i=0;i<count;i++){
   const {window:[x,y,half,drift,length],phase,spread,z,speed}=layer.dust[i];
   const f=fract(phase+time*speed),parallax=(z-1)*.024;
   const xx=x+f*drift+spread*(1+f*3)*half+Math.sin(time*.49+i)*9+cameraX*parallax;
   const yy=y+f*length+cameraY*parallax;
   c.globalAlpha=Math.sin(f*Math.PI)*(.22+z*.15)*(.67+Math.sin(time*1.31+i)*.22);
   const size=z+1;c.fillRect(Math.round(xx),Math.round(yy),size,size);
   if(z===2){c.fillRect(Math.round(xx)-1,Math.round(yy)+1,5,1);
    if(quality==='hd'||quality==='ultra'){c.globalAlpha*=.32;c.drawImage(glow,xx-5,yy-5,12,12);}
   }
  }
  c.restore();
 }
 // A translucent moving shaft crosses world actors, so PACO is lit when
 // entering the sun rather than remaining visually separate from the scene.
 function heritageAir(c,layer,quality,time,player,reduced){
  if(!layer||quality==='eco')return;
  c.save();c.globalCompositeOperation='screen';
  for(let i=0;i<layer.p.windows.length;i++){
   const [x,y,half,dx,length]=layer.p.windows[i],phase=reduced?0:Math.sin(time*.18+i*1.8),drift=dx+phase*5;
   const progress=clamp((player.y-y)/length);
   const dist=Math.abs(player.x-(x+drift*progress)),near=Math.max(0,1-dist/(half*(1+progress*2.2)));
   const g=c.createLinearGradient(x,y,x+drift,y+length);g.addColorStop(0,'#fff6d778');g.addColorStop(.35,'#ffdfa550');g.addColorStop(.8,'#ffcb721c');g.addColorStop(1,'#ffcb7200');c.fillStyle=g;
   for(const offset of [-.64,-.24,.23,.64]){const a=x+offset*half,span=half*.12,end=a+drift;c.globalAlpha=(layer.p.heritage?.32:.23)+near*(layer.p.heritage?.20:.14)+phase*.025;path(c,[[a-span,y],[a+span,y],[end+span*2.8,y+length],[end-span*2.8,y+length]]);c.fill();}
  }
  c.restore();
 }
 function dissolve(c,width,height,opacity,reduced){
  if(opacity<=0)return;
  c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=opacity;
  c.fillStyle='#131c27';c.fillRect(0,0,width,height);
  if(!reduced){
   const g=c.createLinearGradient(0,0,width,0);
   g.addColorStop(0,'#34281f00');g.addColorStop(.54,'#b982481c');g.addColorStop(1,'#34281f00');
   c.globalAlpha=opacity*(1-opacity);c.fillStyle=g;c.fillRect(0,0,width,height);
  }
  c.restore();
 }
 return {setup,underActors,actorShadow,air,heritageAir,snowOutside,targetSize,dissolve,sampleLight,paintActor,actorVisible};
})();
