/* V51. Articulated walk cycles. Coordinates are in the source sheets.
   Cache only small cutouts. Keep the world origin on the supporting shoe. */
const PacoMotion=(()=>{
 const atlas=new Image(),parts=new WeakMap(),frames=48;
 async function prepare(){
  atlas.src='./assets/motion-v51.webp';
  await atlas.decode();
  if(atlas.width!==1254||atlas.height!==1254)throw Error('Atlas de movimiento PACO inválido');
 }
 function piece(c,img,path,x,y,w,h){
  if(!parts.has(img))parts.set(img,new Map());
  const cache=parts.get(img);
  if(!cache.has(path)){
   const tile=document.createElement('canvas');tile.width=w;tile.height=h;
   const g=tile.getContext('2d');g.translate(-x,-y);g.clip(new Path2D(path));g.drawImage(img,0,0);
   cache.set(path,tile);
  }
  c.drawImage(cache.get(path),x,y);
 }
 function head(c,img,side,woman,x,y,tilt){
  c.save();c.translate(x,y);c.rotate(tilt);c.translate(-136,-151);
  const mask=side?'M0 0H272V146H161L135 141L118 146L95 147L71 158L61 191H0Z':
   woman?'M0 0H272V190H195L181 158L160 153L146 159H120L106 153L87 162L71 190H0Z':
   'M0 0H272V152H158L148 157H123L110 152H0Z';
  piece(c,img,mask,0,0,272,192);c.restore();
 }
 const dances=[
  {neck:[161,477,772,1101],sole:[280,280,281,281],order:[0,1,2,1,3,1,2,0]},
  {neck:[161,474,788,1096],sole:[594,594,594,594],order:[0,1,2,3,2,1,3,1]}
 ];
 function dance(c,img,woman,time){
  const song=dances[+woman],t=time*5,step=Math.floor(t),i=song.order[step%8];
  const swing=Math.sin(t*Math.PI/4),pulse=Math.sin(Math.PI*(t-step));
  const x=i*314,y=woman?314:0,neck=song.neck[i],sole=song.sole[i];
  c.translate(9*swing,0);c.scale(step%16<8?.88:-.88,.88);
  c.rotate(.015*swing);
  c.drawImage(atlas,x,y,312,307,x-neck,y-sole,312,307);
  // Keep asymmetrical hair and accessories on their original side.
  if(step%16>=8)c.scale(-1,1);
  c.translate(0,(woman?380:74)-sole+4*pulse);
  c.scale(1/.88,1/.88);
  head(c,img,false,woman,0,0,swing*.115);
 }
 function profile(c,img,woman,s,lift,fast){
  const a=(fast?.65:.51)*s;
  // Vertical reach of the rotated boot, including its toe.
  const boot=angle=>Math.max(...[[-25,124],[39,127],[46,121],[0,129]].map(([x,y])=>y*Math.cos(angle)+x*Math.sin(angle)));
  const reach=Math.max(boot(a)-Math.max(0,lift)*(fast?27:18),boot(-a)-Math.max(0,-lift)*(fast?27:18));
  c.translate(0,-reach*.88-1.5);c.scale(.88,.88);
  function leg(sign){
   c.save();c.translate(0,-Math.max(0,lift*sign)*(fast?27:18));
   c.rotate(sign*a);c.translate(-461,-1083);
   c.fillStyle='#101025';c.beginPath();c.roundRect(436,1076,53,58,9);c.fill();
   c.fillStyle='#303f72';c.fillRect(441,1081,43,32);
   piece(c,atlas,'M436 1111H488L488 1172L510 1186V1214H432L435 1181Z',432,1111,78,103);
   c.restore();
  }
  function arm(sign){
   c.save();c.translate(-3,-72);c.rotate(sign*a*1.2);c.translate(-460,-1024);
   piece(c,atlas,'M439 1049Q434 1002 465 1007Q484 1011 482 1051L487 1070Q504 1076 500 1098Q491 1114 467 1109L459 1102L459 1091L446 1058Z',433,1004,72,111);
   c.restore();
  }
  arm(-1);leg(-1);leg(1);
  c.save();c.translate(-462,-1083);
  piece(c,atlas,'M390 986H535L509 1065L502 1066L498 1080H390Z',390,986,145,100);
  // The source arm is baked into the shirt. Cover its socket under the swinging sleeve.
  c.fillStyle='#171731';c.beginPath();c.roundRect(436,1010,56,76,14);c.fill();
  const fabric=c.createLinearGradient(441,1010,482,1083);
  fabric.addColorStop(0,'#20254d');fabric.addColorStop(.7,'#283563');fabric.addColorStop(1,'#1a2044');
  c.fillStyle=fabric;c.beginPath();c.roundRect(440,1013,57,69,12);c.fill();
  c.restore();arm(1);
  c.scale(1/.88,1/.88);
  head(c,img,true,woman,1,-67,fast?.07:.018*s);
 }
 function frontal(c,img,woman,rear,s,lift,fast){
  const bounce=4*s*s,travel=fast?23:16;
  c.translate(0,-111+bounce);
  c.fillStyle='#161932';c.fillRect(-29,-7,58,24);
  for(const sign of [-1,1]){
   const rising=Math.max(0,sign*lift),swing=sign*s;
   c.save();c.scale(sign,1);c.translate(0,-bounce-rising*travel);
   c.rotate(.023*swing);
   if(rear){
    c.translate(-136,-231);
    piece(c,img,'M135 228H175L187 269V345H135Z',135,228,52,117);
   }else{
    c.scale(.87,.87);c.translate(-158,-772);
    piece(c,atlas,swing>.55?'M157 762H192L214 798V853H157Z':'M157 762H192L214 798V901H157Z',157,762,57,139);
    if(swing>.55){
     c.translate(-306,-3);
     piece(c,atlas,'M468 837L511 837L517 872L506 902H462V854Z',462,837,55,65);
    }
   }
   c.restore();
  }
  c.translate(s*3,0);c.rotate(.026*s);
  if(rear){
   c.translate(-136,-228);
   piece(c,img,'M0 0H272V262H175L169 250H102L96 262H0Z',0,0,272,263);
   return;
  }
  c.save();c.scale(.87,.87);c.translate(-158,-770);
  piece(c,atlas,'M112 692L140 677H182L204 697L197 761L191 770H121L117 759Z',111,677,94,94);
  c.restore();
  for(const sign of [-1,1]){
   c.save();c.scale(sign*.87,.87);c.translate(44,-69);
   c.rotate(.08*sign*s);c.translate(-202,-701-5*sign*s);
   piece(c,atlas,'M199 690L225 707L240 776L232 797H193L192 765L197 747Z',190,690,51,108);
   c.restore();
  }
  head(c,img,false,woman,0,-70,-.04*s);
 }
 function draw(c,img,woman,d,action,phase,time,h){
  c.save();c.imageSmoothingEnabled=true;c.scale(h/326,h/326);
  if(action==='dance')dance(c,img,woman,time);
  else{
   const angle=Math.floor(phase*frames)*Math.PI*2/frames;
   const args=[Math.sin(angle),Math.cos(angle),action==='run'];
   if(d==='left')c.scale(-1,1);
   if(d==='right'||d==='left')profile(c,img,woman,...args);
   else frontal(c,img,woman,d==='up',...args);
  }
  c.restore();return true;
 }
 return Object.freeze({prepare,draw,frames});
})();
