// The original EI helmet, face, gloves and embroidered mark remain atlas artwork.
// 450 design units from crown to sole, with the origin at the player's feet.
const PacoAvatar=(()=>{
 const {sin,cos,PI,abs,max}=Math;
 const suits={
  classic:['#363340','#575360','#787480','#aba5ae'],
  marine:['#0b2540','#15466c','#236197','#4e9abf'],
  field:['#133d41','#126562','#1d8a7a','#5abca0'],
  festive:['#621934','#982337','#cf3644','#ef6661']
 };
 const pants=['#16192d','#252944','#363d61','#535e82'];
 const hair=['#27151e','#452431','#6f3930','#a95936'];
 const skin=['#9d4824','#d17640','#f4a466','#ffce8b'];
 const boot=['#191522','#312b36','#4e4145','#796469'];
 const outline='#100f1b';
 const validName=v=>typeof v==='string'?Array.from(v.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').trim()).slice(0,22).join('')||'PACO':'PACO';
 function clean(v){
  return {sex:v?.sex==='woman'?'woman':'man',suit:Object.hasOwn(suits,v?.suit)?v.suit:'classic'};
 }
 const parts=new Map();
 function part(key,w,h,paint){
  if(!parts.has(key)){
   const el=document.createElement('canvas');el.width=w;el.height=h;
   paint(el.getContext('2d'));parts.set(key,el);
  }
  return parts.get(key);
 }
 function fill(c,path,color,stroke=0){
  const p=new Path2D(path);
  if(stroke){c.lineWidth=stroke;c.strokeStyle=outline;c.stroke(p)}
  c.fillStyle=color;c.fill(p);
 }
 function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=color;c.fill();
 }
 function mark(){
  return part('ei',30,40,c=>{
   c.drawImage(atlases.down,169,242,30,40,0,0,30,40);
   const im=c.getImageData(0,0,30,40);
   for(let i=0;i<im.data.length;i+=4)im.data[i+3]=Math.max(0,(im.data[i]-154)*2.6);
   c.putImageData(im,0,0);
  });
 }
 function face(dir,woman,blink){
  return part(dir+woman+blink,324,228,c=>{
   c.save();
   const cut={
    down:'M0 0H324V207H214L204 215L185 225H139L119 216L110 208H0Z',
    up:'M0 0H324V195H0Z',
    right:'M0 0H324V216H171L142 203L125 201H0Z',
    left:'M0 0H324V205H197L172 216L115 224H0Z'
   };
   c.clip(new Path2D(cut[dir]));c.drawImage(atlases[dir],0,0);c.restore();
   if(dir==='up')return;
   const front=dir==='down';
   if(dir==='left'){c.translate(324,5);c.scale(-1,1)}
   if(woman){
    if(front){
     fill(c,'M124 170L144 168H183L205 171V190L187 204H137L124 186Z','#f4a265');
     oval(c,163,172,11,6,'#db7543');oval(c,162,170,10,5,'#ffbe79');
     fill(c,'M144 189Q164 199 182 188Q166 218 144 189','#80243c',4);
     fill(c,'M151 192Q165 196 176 192L173 196H154Z','#fff6de');
     for(const x of [121,206])oval(c,x,175,9,5,'#e48054');
     for(const x of [115,211]){
      c.save();c.translate(x,0);if(x>162)c.scale(-1,1);
      fill(c,'M-5 121L12 117L4 138L0 159L-8 152Z',hair[1]);
      fill(c,'M9 142L1 135L9 149L15 142Z',outline);c.restore();
     }
    }else{
     fill(c,'M184 165L205 170L220 179L234 181L224 193L211 199L186 191Z','#f4a265');
     fill(c,'M189 186Q206 191 219 193L211 201L200 201Z','#9a263d',3);
     fill(c,'M186 140L177 133L184 146L192 142Z',outline);
     oval(c,173,174,8,5,'#e68551');
    }
   }
   if(blink)for(const x of front?[138,191]:[200]){
    oval(c,x,151,front?17:14,18,'#f9ad70');
    fill(c,'M'+(x-11)+' 150q11 7 22 0l-1 5q-10 7-21 0Z',outline);
   }
  });
 }
 function glove(){
  return part('glove',57,59,c=>{
   c.clip(new Path2D('M16 0L46 1L54 28L52 41L39 55H14L2 41L4 12Z'));
   c.drawImage(atlases.down,54,289,57,59,0,0,57,59);
   fill(c,'M2 12L6 34L17 48L38 50L50 39L54 23L57 59H0Z',outline);
  });
 }
 // Articulated segments use discrete bands of light to keep the pixel-art relief.
 function segment(c,x,y,u,v,r,p,band=false){
  c.save();c.translate(x,y);c.rotate(Math.atan2(y-v,x-u)+PI/2);
  const h=Math.hypot(u-x,v-y);
  c.lineCap='round';
  for(const [offset,width,col] of [[0,r+5,outline],[0,r,p[0]],[-.1,r*.88,p[1]],[-.21,r*.7,p[2]],[-.52,r*.22,p[3]]]){
   c.beginPath();c.moveTo(offset*r,0);c.lineTo(offset*r,h);
   c.strokeStyle=col;c.lineWidth=width*2;c.stroke();
  }
  if(band){
   c.fillStyle='#999eb4';c.fillRect(-r,h*.45,2*r,11);
   c.fillStyle='#ece4dd';c.fillRect(-r*.76,h*.45,1.28*r,8);
  }
  c.restore();
 }
 function shoe(c,x,y,side,angle,back){
  c.save();c.translate(x,y);c.rotate(angle);
  if(!side){
   c.drawImage(atlases[back?'up':'down'],back?100:107,400,55,44,-27,-42,55,44);
  }else{
   fill(c,'M-23 -39H17L26 -29Q52 -26 51 -7L45 -3H-23Z',boot[1],9);
   fill(c,'M-19 -31H13L21 -21H42L48 -13H-19Z',boot[2]);
   fill(c,'M16 -19H39L43 -15H6Z',boot[3]);
   c.fillStyle='#a49991';c.fillRect(24,-19,11,3);
   c.fillStyle=boot[0];c.fillRect(-23,-10,71,7);
   c.fillStyle=boot[2];for(let t=-17;t<=40;t+=13)c.fillRect(t,-6,7,3);
  }
  c.restore();
 }
 function torso(c,x,y,side,back,suit){
  const p=suits[suit],w=side?36:49;
  c.save();c.translate(x,y);c.scale(w/49,1);
  fill(c,'M-49 8L-46 -69Q-43 -89 -21 -91H23Q48 -87 47 -63L49 6Z',p[0],10);
  fill(c,'M-42 -15V-70L-29 -85H33L39 -66L37 -16Z',p[1]);
  fill(c,'M-38 -77L-23 -87H23L34 -68L31 -27L12 -17H-39Z',p[2]);
  if(suit==='field'){
   for(const k of [-43,29]){c.fillStyle='#ff9427';c.fillRect(k,-77,14,65);c.fillStyle='#ffbf4b';c.fillRect(k,-74,6,60)}
   c.fillStyle='#fee5ad';c.fillRect(-45,-30,91,9);
  }
  if(!back){
   fill(c,'M-34 -83L-4 -67L-29 -56Z M35 -83L5 -67L32 -56Z',p[3],6);
   c.fillStyle=p[0];c.fillRect(-3,-69,5,51);
   c.fillStyle=p[3];c.fillRect(-1,-55,3,4);c.fillRect(-1,-44,3,4);
  }
  if(suit==='festive'){
   fill(c,'M-48 -89H46L40 -64H-44Z','#fcf2d7',6);
   fill(c,'M-39 -66H-19L-24 -29H-46Z','#fdf2d7',5);
  }
  c.fillStyle='#261e2a';c.fillRect(-49,-10,98,16);
  for(const i of [-39,31]){c.fillStyle=pants[2];c.fillRect(i,-10,9,17)}
  const buckle=side?25:-15;
  c.fillStyle='#b7afbb';c.fillRect(buckle,-11,30,19);c.fillStyle='#181420';c.fillRect(buckle+5,-6,20,9);
  c.drawImage(mark(),back?-17:side?13:6,back?-74:-63,back?36:25,back?48:33);
  c.restore();
 }
 function draw(c,style,dir,action,phase,time,bend=0,reduced=false,mix=1){
  const side=dir==='right'||dir==='left',back=dir==='up',flip=dir==='left';
  const woman=style.sex==='woman',dance=action==='dance',run=action==='run',moving=run||action==='walk';
  const a=phase*2*PI,b=time*PI*2,step=moving?sin(a):0;
  const groove=dance&&!reduced?sin(b)*mix:0,beat=dance&&!reduced?cos(b*2+.52)*mix:0;
  const crouch=bend*(side ? .9:.85);
  const hipX=side?-24*crouch+groove*13:groove*24;
  const hipY=298+76*crouch+(dance?28*mix+beat*13:0)-(run?19:9)*abs(step);
  const chestX=hipX+(side?32*crouch+(run?15:0):step*4)-groove*14+(dance&&!reduced?cos(b)*5*mix:0);
  const chestY=hipY+(moving||reduced?0:2*sin(time*3));
  c.save();c.lineJoin='round';c.translate(0,-442);
  if(flip)c.scale(-1,1);
  function leg(k){
   const stride=k*step,lift=moving?max(0,k*cos(a))*(run?52:24):0;
   const footX=side?stride*(run?66:48)+k*(12*crouch+6):k*(27+16*crouch+(dance?18*mix:0));
   const sole=440-lift-(side?0:10*max(0,-stride))-(dance?max(0,k*groove)*14:0);
   const thigh=hipX+(side?0:k*23);
   const knee=(thigh+footX)/2+(side?48*crouch+lift*.78+(dance?22*mix:0):k*(20*crouch+(dance?10*mix:0)));
   const y=(hipY+sole-29)/2-12*crouch;
   segment(c,thigh,hipY,knee,y,25,pants);
   segment(c,knee,y,footX,sole-31,22,pants,true);
   c.save();c.translate(thigh,hipY);c.rotate(Math.atan2(thigh-knee,y-hipY));
   if(!side)c.translate(k*11,0);
   fill(c,'M-13 24H13V50L6 55H-11Z',pants[2],5);
   fill(c,'M-13 23H13V32L0 35L-13 32Z',pants[3],4);
   c.restore();
   shoe(c,footX,sole,side,side?lift*.008:0,back);
  }
  function arm(k){
   const sx=chestX+(side?k*-9:k*48),sy=chestY-61;
   const swing=-step*k*(run?76:55);
   const dx=side?swing+(run?32:9)+crouch*46:k*(29+abs(step)*6);
   const elbowX=sx+(side?dx*.58-16:k*22),elbowY=sy+38-abs(step)*8-(dance?16:0);
   const handX=sx+dx+(dance?k*18*mix:0);
   const handY=sy+82-(side?abs(swing)*.48+(run?22:0):max(0,-k*step)*(run?68:34))-crouch*53-(dance?62*mix+k*groove*39:0);
   segment(c,elbowX,elbowY,handX,handY,15,style.suit==='classic'?skin:suits[style.suit]);
   const p=suits[style.suit];
   segment(c,sx,sy,elbowX,elbowY,19,p,style.suit==='marine');
   c.save();c.translate(elbowX,elbowY);c.rotate(Math.atan2(sx-elbowX,elbowY-sy));
   fill(c,'M-21 -9H21V6H-21Z',p[3],5);
   c.fillStyle=p[1];c.fillRect(10,-8,10,13);c.restore();
   c.save();c.translate(handX,handY);c.rotate(Math.atan2(elbowX-handX,handY-elbowY));
   if(k===1)c.scale(-1,1);c.drawImage(glove(),-28,-22);c.restore();
  }
  const near=side?1:step>0?1:-1;
  if(side)arm(-1);
  leg(-near);leg(near);
  oval(c,hipX,hipY+3,side?38:51,24,pants[1]);
  segment(c,chestX,chestY-108,chestX,chestY-76,21,skin);
  if(!side&&back){arm(-1);arm(1)}
  torso(c,chestX,chestY,side,back,style.suit);
  if(!side&&!back)arm(-1);
  if(!back||side)arm(1);
  c.translate(chestX+(side?8*crouch:0),chestY-114);
  c.rotate((side?(run ? .095:.05*crouch):step*.025)+groove*.095);
  function ponytail(){
   c.save();c.translate(side?-66:0,back?-33:-29);
   c.rotate((side ? .36:0)+step*.23+groove*.32);
   fill(c,'M-15 0Q-41 28 -25 73L-33 90Q27 92 21 44L12 5Z',hair[1],8);
   fill(c,'M-13 13Q-29 39 -19 72L-9 48L-7 17Z',hair[2]);
   c.fillStyle='#f3ae2b';c.fillRect(-18,1,35,11);c.restore();
  }
  if(woman&&side)ponytail();
  if(flip)c.scale(-1,1);
  c.drawImage(face(dir,woman,!reduced&&time%4.2>4.07),-162,-189);
  if(woman&&back)ponytail();
  c.restore();
 }
 return {clean,validName,draw};
})();
