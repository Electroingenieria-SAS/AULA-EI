/* V79.2 — original NPC atlas, diegetic role props and autonomous wildlife.
   Mission actors retain their original coordinates and interaction state. */
const PacoLiving=(()=>{
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
 const roles={guide:'map',librarian:'book',supervisor:'radio',warehouse:'box',coordinator:'clipboard',receptionist:'folder',analyst:'tablet',executive:'folder',olga:'clipboard',caroler:'sing',archive:'folder',audit:'clipboard',process:'tablet',team1:'box',team2:'radio',team3:'cup',team4:'map'};
 const durations={map:4.8,book:5.4,radio:4.1,box:4.9,clipboard:4.5,folder:4.7,tablet:4.3,sing:5.2,cup:4.2};
 const props=new Map();let residents=[],wild=[],clock=0,scene='',celebrateUntil=0,placed=false;
 const seed=s=>[...s].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
 function prop(kind,frame=0){
  const key=kind+':'+frame;if(props.has(key))return props.get(key);
  const c=document.createElement('canvas');c.width=c.height=40;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  const r=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  // Native 40px cut-paper miniatures; no fonts or emoji inside sprites.
  if(kind==='book'||kind==='map'){
   r(4,10,32,21,'#3b302c');r(5,8,15,20,'#916044');r(20,8,15,20,'#79503c');
   r(6,7,13,18,'#e4c994');r(21,7,13,18,'#f4deb0');r(19,9,2,18,'#ac8456');r(6,8,12,2,'#fff1cb');r(22,8,12,2,'#fff1cb');
   if(kind==='book'){for(let y=12;y<24;y+=3){r(8,y,9,1,'#947957');r(23,y,8,1,'#a18a67')}if(frame){r(15,7,7,18,'#fff4d7');r(18,8,2,17,'#bd9f70')}}
   else{r(8,12,5,4,'#79965e');r(25,15,7,5,'#7ca59b');r(13,16,2,6,'#b16c4d');r(14,21,11,2,'#b16c4d');r(25,18,2,5,'#a85638')}
  }else if(kind==='box'){
   r(5,12,30,19,'#48392d');r(6,10,28,19,'#bc8b54');r(6,10,28,4,'#e0b675');r(25,14,9,15,'#8d633d');r(17,10,5,19,'#ead2a1');r(8,19,7,6,'#efe4c8');r(9,21,5,1,'#6a5945');r(27,24,5,2,'#e3c490');
  }else if(kind==='folder'||kind==='clipboard'){
   r(9,5,23,30,'#3d352d');r(8,4,23,29,'#a67b4f');r(10,7,19,23,'#f3e5c8');r(15,4,9,5,'#596b70');
   for(let y=13;y<=26;y+=4){r(13,y,12,1,'#9b907b');r(12,y,2,2,y<13+frame*4?'#567a62':'#b5aa90')}
   if(kind==='folder'){r(7,22,25,10,'#c59b52');r(7,20,12,3,'#e7c781');r(8,30,23,2,'#8c643d')}
   else {r(27-frame*2,19+frame,2,9,'#394c59');r(27-frame*2,18+frame,2,2,'#d4ab5a')}
  }else if(kind==='tablet'||kind==='radio'){
   const radio=kind==='radio',x=radio?13:6,w=radio?15:28;
   r(x,7,w,26,'#1c303a');r(x+1,8,w-2,23,'#46606a');r(x+3,10,w-6,radio?9:17,'#193d48');
   r(x+4,11,w-8,2,'#9ecbc6');if(!radio)for(let i=0;i<3;i++)r(x+4,16+i*3,5+((i+frame)%3)*4,2,'#72bfa5');
   r(x+3,29,w-6,1,'#adbdbe');if(radio){r(24,2,2,7,'#394650');r(17,22,7,2,'#9ca9a5');r(17,25,7,2,'#9ca9a5');r(24,11,2,2,frame?'#f1cc78':'#749889')}
  }else if(kind==='cup'){
   r(11,12,18,20,'#5d4c3e');r(10,11,17,19,'#dbbd87');r(12,12,13,4,'#6e4b36');r(12,16,13,12,'#f7e4bd');r(26,16,5,9,'#a68b64');r(27,18,3,5,'#ebd1a1');r(15,18,6,8,'#77a0a4');
  }
  props.set(key,c);return c;
 }
 function reset(name=''){scene=name;clock=0;residents=[];wild=[];placed=false;celebrateUntil=0}
 function celebrate(){celebrateUntil=clock+4.5}
 function residentGreeting(n,distance){if(distance>126)n.greetAt=null;else if(distance<100&&n.greetAt==null)n.greetAt=clock;const age=clock-(n.greetAt??-100);return age>=0&&age<1.8?[0,1,2,3,2,1,0][Math.min(6,Math.floor(age*4))]:0}
 function roleVisual(n,base,o){
  if(!o.enabled||o.speaking||o.moving)return {...base,prop:null};
  const id=n.atlasId||n.id,role=roles[id];if(!role)return base;
  const kind=o.sky==='night'&&id!=='caroler'&&seed(n.id)%3===0?'cup':role;
  const t=clock+seed(n.id)%37*.071,duration=durations[kind]||5,period=duration+2.8;
  const f=t%period,near=o.distance<105;
  if(o.dancing&&o.distance<145||clock<celebrateUntil&&o.distance<210){
   return {...base,frame:[0,1,2,3,2,1][Math.floor(t*7)%6],breath:Math.sin(t*9)*.018,lean:Math.sin(t*5)*.036,state:'celebrate',prop:null};
  }
  if(base.state==='greeting')return {...base,prop:null};
  if(o.partner&&!near){const first=n.id<o.partner.id,pair=[n.id,o.partner.id].sort().join(':'),phase=(clock+seed(pair)%29*.17)%9.5;if(phase<3.6){const speaking=(Math.floor(phase/.9)%2===0)===first;return {...base,frame:speaking?[0,1,2,1][Math.floor(phase*5)%4]:0,lean:o.partner.x<n.x?-.023:.023,state:speaking?'chat':'listen',prop:null}}}
  if(near)return {...base,lean:o.player.x<n.x?-.018:.018,prop:null};
  if(f>duration)return {...base,prop:null};
  if(kind==='sing')return {...base,frame:[0,1,2,1][Math.floor(f*4)%4],state:'sing',prop:null};
  const lift=clamp(f/.4)*clamp((duration-f)/.4),beat=Math.floor(f*2.4)%4;
  return {...base,frame:1,lean:Math.sin(f*1.8)*.013,state:'work',prop:{kind,frame:beat,lift,phase:f}};
 }
 function drawProp(c,n,h,v){
  const p=v.prop;if(!p||p.lift<=0)return;
  const width=h*.38,side=['radio','cup'].includes(p.kind)?-1:0,x=n.x+side*h*.17,y=n.y-h*.46+(1-p.lift)*10;
  c.save();c.globalAlpha=p.lift;c.imageSmoothingEnabled=false;
  c.translate(Math.round(x),Math.round(y));c.rotate(Math.sin(p.phase*2.3)*.035);c.drawImage(prop(p.kind,p.frame),-width/2,-width/2,width,width);
  if(p.kind==='cup'){for(let i=0;i<3;i++){const q=(p.phase*.7+i*.31)%1;c.globalAlpha=p.lift*(1-q)*.45;c.fillStyle='#f9e8c9';c.fillRect(Math.round(Math.sin(q*5+i)*2),-width*.35-q*9,1,3)}}
  c.restore()
 }
 function partner(n,actors){return actors.filter(a=>a.id!==n.id&&!a.item&&Math.abs(a.y-n.y)<72&&Math.hypot(a.x-n.x,a.y-n.y)<180).sort((a,b)=>Math.hypot(a.x-n.x,a.y-n.y)-Math.hypot(b.x-n.x,b.y-n.y))[0]||null}
 const homes=[{id:'resident-maintenance',atlasId:'team1',x:555,y:835},{id:'resident-admin',atlasId:'team4',x:850,y:650},{id:'resident-visitor',atlasId:'team2',x:1020,y:445}];
 function spawn(o){
  if(placed||scene!=='campus')return;placed=true;
  for(const spec of homes){
   const candidates=[];for(let r=0;r<=100;r+=20)for(let i=0;i<8;i++){const a=i*TAU/8;candidates.push({x:Math.round(spec.x+Math.cos(a)*r),y:Math.round(spec.y+Math.sin(a)*r)})}
   let result=null;for(const p of candidates){
    if(!o.free(p.x,p.y)||Math.hypot(p.x-o.player.x,p.y-o.player.y)<60||residents.some(n=>Math.hypot(n.x-p.x,n.y-p.y)<95))continue;
    for(const dir of [1,-1]){let len=64;while(len>=24){let ok=true;for(let d=0;d<=len;d+=4)if(!o.free(p.x+dir*d,p.y)){ok=false;break}if(ok){result={...spec,...p,homeX:p.x,end:p.x+dir*len,target:p.x+dir*len,wait:1+residents.length*.7,step:{moving:false,direction:dir,distance:0}};break}len-=16}if(result)break}
    if(result)break;
   }
   if(result)residents.push(result);
  }
  const anchors=[[574,329],[855,335],[356,510],[1110,550],[468,864],[1220,480],[1060,902],[782,730],[437,340],[982,600]];
  for(let i=0;i<anchors.length;i++){
   const [x,y]=anchors[i];let p=null;for(const dy of [0,12,-12,24,-24,40,-40])for(const dx of [0,12,-12,24,-24,40,-40]){if(!p&&o.free(x+dx,y+dy))p={x:x+dx,y:y+dy}}
   if(p)wild.push({...p,homeX:p.x,homeY:p.y,id:i,type:i<5?'bird':'butterfly',z:i<5?0:10,mode:'rest',age:0,vx:0,vy:0,dir:i%2?1:-1});
  }
 }
 function update(dt,o){
  if(o.scene!==scene)reset(o.scene);if(!o.enabled)return;dt=clamp(dt,0,.05);clock+=dt;spawn(o);
  const night=o.sky==='night';
  for(const n of residents){n.step.moving=false;const d=Math.hypot(n.x-o.player.x,n.y-o.player.y);if(d<54||night||o.fishing||o.dancing&&d<145)continue;
   if(n.wait>0){n.wait-=dt;continue}
   const dx=n.target-n.x,amount=Math.min(Math.abs(dx),dt*23),dir=Math.sign(dx);
   if(amount<.01){n.target=n.target===n.end?n.homeX:n.end;n.wait=2.2+(seed(n.id)%3);continue}
   const nx=n.x+dir*amount;if(!o.free(nx,n.y)||residents.some(a=>a!==n&&Math.hypot(a.x-nx,a.y-n.y)<38)||Math.hypot(nx-o.player.x,n.y-o.player.y)<54){n.wait=.5;continue}
   n.x=nx;n.step.moving=true;n.step.direction=dir;n.step.distance+=amount;
  }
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
 const sheets=new Map();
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
 function diagnostics(){return {scene,clock,residents:residents.map(n=>({id:n.id,x:n.x,y:n.y,moving:n.step.moving})),wildlife:wild.map(w=>({id:w.id,x:w.x,y:w.y,z:w.z,type:w.type,mode:w.mode})),props:props.size,wildSprites:sheets.size}}
 return {reset,celebrate,residentGreeting,roleVisual,drawProp,partner,update,residents:()=>residents,wildlife:()=>wild,drawWild,prop,wildlifeSprite,diagnostics};
})();
