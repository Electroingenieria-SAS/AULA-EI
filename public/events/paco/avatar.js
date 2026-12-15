// The original PACO face, EI helmets and embroidered mark come from the approved atlas.
// 450 design units from crown to sole, with the origin at the player's feet.
const PacoAvatar=(()=>{
 const {sin,cos,PI,abs,max}=Math;
 const suits={
  classic:['#363340','#575360','#787480','#aba5ae'],
  marine:['#0b2540','#15466c','#236197','#4e9abf'],
  field:['#133d41','#126562','#1d8a7a','#5abca0'],
  festive:['#621934','#982337','#cf3644','#ef6661']
 };
 const hair=['#27151e','#452431','#6f3930','#a95936'];
 const outline='#100f1b';
 const validName=v=>typeof v==='string'?Array.from(v.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu,'').trim()).slice(0,22).join('')||'PACO':'PACO';
 const people={
  man:[
   {name:'PACO',tone:1,hair:'short'},
   {name:'Mateo',tone:0,hair:'wave',specs:true},
   {name:'Samuel',tone:2,hair:'fade',beard:true}
  ],
  woman:[
   {name:'Valentina',tone:1,hair:'tail'},
   {name:'Lucía',tone:0,hair:'braid'},
   {name:'Daniela',tone:2,hair:'curl',specs:true}
  ]
 };
 const fabrics={
  navy:['#15182b','#252c47','#384567','#5e6f94'],
  sand:['#493026','#825237','#b88450','#e3bd7c'],
  forest:['#10272d','#204043','#37615b','#72907a']
 };
 const leather={
  graphite:['#181421','#312935','#534651','#887478'],
  honey:['#362024','#763927','#b65f27','#f4a947'],
  coffee:['#20141b','#48262b','#783d30','#ba7547']
 };
 const tones=[
  ['#b06147','#df936b','#ffc69a','#ffe3bf'],
  ['#934125','#cb683d','#f49a60','#ffc085'],
  ['#522333','#75342a','#994d34','#cb7650']
 ];
 function clean(v){
  const pick=(k,table,fallback)=>typeof v?.[k]==='string'&&Object.hasOwn(table,v[k])?v[k]:fallback;
  return {sex:v?.sex==='woman'?'woman':'man',model:[1,2].includes(v?.model)?v.model:0,
   suit:pick('suit',suits,'classic'),pants:pick('pants',fabrics,'navy'),boots:pick('boots',leather,'graphite')};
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
  c.fillStyle=ink.get(c)?.get(color)??color;c.fill(p);
 }
 function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fillStyle=ink.get(c)?.get(color)??color;c.fill();
 }
 function mark(){
  return part('ei',30,40,c=>{
   c.drawImage(atlases.down,169,242,30,40,0,0,30,40);
   const im=c.getImageData(0,0,30,40);
   for(let i=0;i<im.data.length;i+=4)im.data[i+3]=Math.max(0,(im.data[i]-154)*2.6);
   c.putImageData(im,0,0);
  });
 }
 function glasses(c,side){
  c.save();c.lineWidth=5;c.strokeStyle='#161e31';c.lineJoin='round';
  const lenses=side?[198]:[135,189];
  for(const x of lenses){
   const frame=new Path2D();frame.roundRect(x-20,136,40,36,11);
   c.fillStyle='#94e9ff20';c.fill(frame);c.stroke(frame);
   fill(c,'M'+(x-14)+' 147l5 -6h10l-15 13Z','#e2fffd95');
   c.fillStyle='#d9b669';c.fillRect(x-18,142,4,4);
  }
  if(side)fill(c,'M142 144L180 145V151L141 149Z','#171629');
  else fill(c,'M154 149Q162 145 170 149V155Q162 151 154 155ZM101 144L116 146V152L101 150ZM207 146L223 144V150L207 152Z','#151727');
  c.restore();
 }
 // These colors apply only to the hand-drawn portrait, before helmet and glasses.
 function portraitColors(model){

  const colors=tones[model.tone];
  const swaps=new Map();
  function swap(src,dst){swaps.set('#'+src,dst)}
  for(const [i,group] of [['b55539','773c31'],['cf6c42','d7764d','da7545'],['ffa86a','ffa466','ed935c','ffb977'],['ffc183','ffc085','ffdc9a']].entries()){
   for(const col of group)swap(col,colors[i]);
  }
  if(model.tone===2){
   swap('f58261','#aa4b3e');swap('f78565','#aa4b3e');swap('ffac7e','#c7684b');swap('ffae7e','#c7684b');
   swap('682032','#481728');swap('702337','#481728');
   swap('452431','#241c2b');swap('6f3930','#3f2a39');swap('a95936','#604050');
  }
  if(model.tone===0){
   swap('452431','#733020');swap('6f3930','#a14320');swap('a95936','#ed863b');
  }
  return swaps;
 }
 const ink=new WeakMap();
 function details(c,model,side,back){
  if(model.beard&&!back){
   if(side){
    fill(c,'M150 166L170 188L195 185L218 186Q222 216 193 219Q155 216 150 166',hair[0],4);
    fill(c,'M166 190Q182 209 211 205Q188 222 166 190',hair[2]);
    fill(c,'M187 188L216 189Q207 201 187 188Z','#fff8dc');
   }else{
    fill(c,'M105 166L127 185Q162 171 197 185L219 166Q219 216 165 226Q105 218 105 166Z',hair[0],5);
    fill(c,'M118 187Q159 226 206 188Q170 246 118 187Z',hair[2]);
    fill(c,'M140 188L184 188Q165 217 140 188Z','#fff4df');
    fill(c,'M132 192Q149 176 162 185Q180 176 193 192L163 189Z',hair[1]);
   }
  }
  if(!back&&(model.hair==='wave'||model.beard)){
   for(const x of side?[196]:[135,189]){
    fill(c,'M'+(x-15)+' 130q15 -9 31 -3v6q-17 -4 -31 4Z',hair[0]);
   }
   if(!side){
    oval(c,162,171,13,8,tones[model.tone][1]);oval(c,162,168,12,8,tones[model.tone][2]);
    oval(c,161,166,7,3,tones[model.tone][3]);
   }
   if(!model.beard){
    if(side)fill(c,'M186 184L217 179Q200 198 186 184Z','#552135');
    else fill(c,'M139 185Q162 189 185 185Q163 207 139 185Z','#fff9da',4);
   }
  }
  if(model.hair==='wave'||model.hair==='braid'){
   fill(c,side?'M117 119L189 116Q181 142 152 139L161 132L127 143Z':'M107 110H185Q161 136 129 138L140 128L108 137Z',hair[1]);
   fill(c,side?'M124 124H175L147 131Z':'M115 118H165L138 125Z',hair[3]);
  }
  if(model.hair==='curl'||model.hair==='fade'){
   for(let i=0;i<9;i++){
    const x=side?97+9*i:109+13*i,y=120+5*sin(i*2);
    oval(c,x,y,12,14,hair[0]);oval(c,x-1,y-2,10,12,hair[1]);oval(c,x-3,y-5,6,4,hair[2]);
   }
  }
  if(model.hair==='braid'&&!back){
   for(const x of side?[175]:[123,201])for(const [u,v] of [[-5,0],[1,3],[7,-1]])oval(c,x+u,173+v,1.7,1.6,'#bc6843');
  }
  if(model.specs&&!back)glasses(c,side);
 }
 // Face plates share only the hard hat. Profiles mirror the anatomy, never the EI mark.
 function eye(c,x,y,lid,man){
  c.save();c.translate(x,y);
  if(man)c.scale(.9,.87);
  fill(c,'M-16 -21Q-6 -32 12 -24L13 -21Q0 -25 -13 -17Z','#53232a');
  if(lid===2){
   fill(c,'M-15 3Q0 11 15 2L13 8Q0 16 -18 5Z','#32182a');
  }else{
   c.scale(1,lid===1 ? .56:1);
   oval(c,0,0,14,17,'#fff6e9');oval(c,2,0,11,16,'#271523');
   oval(c,2,5,9,10,'#88412b');oval(c,2,-2,8,13,'#20111d');
   fill(c,'M-7 9Q1 17 10 7L7 13L1 16L-4 14Z','#e79340');
   oval(c,6,-7,4,5,'#ffffff');oval(c,-3,-1,2,2,'#fffbe7');
   fill(c,man?'M-16 0Q-2 -34 15 -4L12 -3Q-1 -25 -15 4Z':'M-15 6L-16 -4L-22 -11L-14 -9L-17 -17L-11 -14Q5 -27 15 -8L15 -2Q4 -21 -10 -8Z','#291224');
  }
  c.restore();
 }
 function ear(c,x,y,man){
  oval(c,x,y,16,19,outline);oval(c,x,y,12,15,'#ed935c');
  oval(c,x,y,7,9,'#b55539');oval(c,x+3,y+5,5,6,'#ffb977');
  if(man)return;
  oval(c,x,y+14,5,5,'#773c31');oval(c,x,y+13,4,4,'#ffcf53');oval(c,x-1,y+11,2,2,'#fff5ae');
 }
 function portrait(c,dir,lid,smile,model){
  const man=model.hair==='wave'||model.beard;
  ink.set(c,portraitColors(model));
  const side=dir==='left'||dir==='right';
  c.save();
  if(dir==='left'){c.translate(324,2);c.scale(-1,1)}
  if(side){
   fill(c,'M90 102Q75 146 103 184Q117 202 148 201L171 168L212 117Z',hair[0],9);
   fill(c,'M91 132Q95 182 130 187L156 136Z',hair[1]);
   fill(c,'M106 158L110 174L126 183L117 163L131 173L142 146Z',hair[2]);
   fill(c,'M133 111H220L220 151Q237 161 221 167L217 191Q214 214 185 214Q153 212 137 186Z','#cf6c42',9);
   fill(c,'M148 128H217L218 152L225 160L218 164L213 191Q207 210 186 209L157 195L145 168Z','#ffa86a');
   fill(c,'M162 133H215L217 153L224 159L214 165L210 182L190 196L166 179Z','#ffc183');
   fill(c,'M107 124H191Q185 141 161 149L154 171L139 174L117 150Z',hair[0]);
   fill(c,'M116 127L178 125Q171 137 148 146L141 164L134 144Z',hair[2]);
   fill(c,'M129 128H157L147 134L137 136Z',hair[3]);
   ear(c,141,167,man);eye(c,197,151,lid,man);
   if(!man){oval(c,177,176,11,5,'#f78565');oval(c,174,174,5,2,'#ffae7e')}
   fill(c,smile?'M190 181Q206 186 216 178Q211 205 190 181Z':'M190 181Q205 186 216 178Q206 194 190 181Z','#702337');
   if(smile)fill(c,'M200 185L214 182L211 186L204 187Z','#fff1de');
  }else if(dir==='up'){
   ear(c,97,156,man);ear(c,227,156,man);
   fill(c,'M95 111Q94 190 145 198H179Q230 189 229 113Z',hair[0],9);
   fill(c,'M102 128Q109 180 156 186L168 181Q209 185 222 126Z',hair[1]);
   fill(c,'M110 138L137 153L122 134L166 155L202 133L191 151L215 138Q162 195 110 138Z',hair[2]);
  }else{
   fill(c,'M94 105Q82 148 101 192L118 208L123 190H203L211 207Q241 181 230 106Z',hair[1],9);
   ear(c,101,164,man);ear(c,223,164,man);
   fill(c,'M104 112H220V166Q219 202 178 219Q162 224 146 219Q105 204 104 166Z','#d7764d',8);
   fill(c,'M109 123H215V166Q216 199 177 215Q159 220 141 209Q107 192 109 162Z','#ffa466');
   fill(c,'M114 134Q169 129 210 126V166Q209 198 170 210L151 206L119 182Z','#ffc085');
   if(!man)for(const k of [-1,1]){
    c.save();c.translate(162,0);c.scale(k,1);
    oval(c,40,175,11,5,'#f58261');oval(c,41,173,5,2,'#ffac7e');
    c.restore();
   }
   eye(c,135,154,lid,man);c.save();c.translate(324,0);c.scale(-1,1);eye(c,135,154,lid,man);c.restore();
   fill(c,'M153 174Q162 178 170 173Q164 184 153 174','#da7545');
   oval(c,162,171,5,3,'#ffdc9a');
   fill(c,smile?'M142 186Q162 194 182 186Q164 220 142 186':'M145 188Q162 195 180 187Q163 207 145 188','#682032');
   if(smile){
    fill(c,'M148 189Q162 194 177 189L174 193Q162 197 151 193Z','#fff7df');
    oval(c,162,199,7,3,'#ff7776');
   }
   fill(c,'M93 109H231L220 157L212 144L208 121Q192 122 177 114Q151 135 115 132L108 157L101 146Z',hair[0]);
   fill(c,'M112 117H163Q141 128 114 128ZM182 113L211 116L217 132Z',hair[2]);
   fill(c,'M120 118H142L127 124H119Z',hair[3]);
  }
  details(c,model,side,dir==='up');
  c.restore();ink.delete(c);
  const brim={
   down:'M0 0H324V135H231L226 125L206 118L179 114H139L102 120L94 137H0Z',
   right:'M0 0H324V122H212L175 121L131 130L78 143H0Z',
   left:'M0 0H324V144L236 140L185 128L137 120L100 120L73 128H0Z',
   up:'M0 0H324V120L216 126L159 132L112 128L70 120H0Z'
  };
  c.clip(new Path2D(brim[dir]));c.drawImage(atlases[dir],0,0);
 }
 function face(dir,model,lid,smile){
  return part(dir+model.name+lid+smile,324,228,c=>{
   c.lineJoin='round';
   if(model.hair!=='short'){portrait(c,dir,lid,smile,model);return}
   const cut={
    down:'M0 0H324V207H214L204 215L185 225H139L119 216L110 208H0Z',
    up:'M0 0H324V195H0Z',
    right:'M0 0H324V216H171L142 203L125 201H0Z',
    left:'M0 0H324V205H197L172 216L115 224H0Z'
   };
   c.clip(new Path2D(cut[dir]));c.drawImage(atlases[dir],0,0);
   if(dir==='up'||!lid)return;
   if(dir==='left'){c.translate(324,5);c.scale(-1,1)}
   for(const x of dir==='down'?[138,191]:[200]){
    if(lid===1){oval(c,x,143,14,8,'#f9ad70');continue}
    oval(c,x,151,dir==='down'?17:14,18,'#f9ad70');
    fill(c,'M'+(x-11)+' 150q11 7 22 0l-1 5q-10 7-21 0Z',outline);
   }
  });
 }
 // Draw a whole bent leg with one perimeter. The knee guides the folds,
 // it is never rendered as a separate circle or outlined joint.
 function leg(c,x,y,kx,ky,ax,ay,p,side,k){
  const points=new Path2D();
  points.moveTo(x-26,y-6);
  points.quadraticCurveTo(kx-25,ky-5,ax-23,ay);
  points.lineTo(ax-25,ay+8);points.lineTo(ax-20,ay+13);
  points.lineTo(ax+23,ay+12);points.lineTo(ax+25,ay+5);
  points.quadraticCurveTo(kx+27,ky,x+26,y-6);points.closePath();
  c.lineWidth=8;c.strokeStyle=outline;c.stroke(points);
  c.fillStyle=p[0];c.fill(points);
  c.save();c.clip(points);
  for(const [i,l,r] of [[1,-24,17],[2,-19,10],[3,-16,-10]]){
   c.fillStyle=p[i];c.beginPath();c.moveTo(x+l,y);c.quadraticCurveTo(kx+l,ky,ax+l,ay+6);
   c.lineTo(ax+r,ay+6);c.quadraticCurveTo(kx+r,ky,x+r,y);c.fill();
  }
  c.translate(ax,ay);c.rotate(Math.atan2(ax-kx,Math.max(12,ay-ky))*.77);
  fill(c,'M-30 -30L7 -23L-28 -23ZM30 -36L-4 -26L30 -29ZM-30 3L12 7L-24 9Z',p[1]);
  fill(c,'M-30 -18Q0 -14 30 -18V-6Q-4 -2 -30 -7Z','#9598a9');
  fill(c,'M-20 -17L11 -15V-6L-20 -7Z','#e5e3da');
  c.restore();
  c.save();c.translate(x,y);c.rotate(Math.atan2(x-kx,Math.max(20,ky-y))*.84);
  if(!side)c.translate(k*10,0);
  fill(c,'M-13 18H14V40L3 45L-12 41Z',p[1],4);
  fill(c,'M-13 17H14V25L3 29L-13 26Z',p[2],3);
  c.fillStyle=p[3];c.fillRect(-11,18,22,3);
  c.restore();
 }
 function shoe(c,x,y,side,angle,back,p){
  c.save();c.translate(x,y);c.rotate(angle);
  if(side){
   fill(c,'M-23 -42H18L26 -29Q52 -26 51 -6L47 -3H-23Z',p[0],8);
   fill(c,'M-19 -37H15L23 -24Q45 -23 48 -13H-19Z',p[1]);
   fill(c,'M-17 -34H10L15 -24L-17 -26ZM6 -14Q24 -31 44 -15Z',p[2]);
   fill(c,'M14 -18Q28 -24 39 -18Z',p[3]);
   c.fillStyle='#b69b79';c.fillRect(8,-33,12,3);c.fillRect(11,-28,12,3);
  }else{
   fill(c,'M-24 -5V-28Q-25 -45 0 -45Q25 -45 24 -28V-5Z',p[0],8);
   fill(c,'M-22 -14V-31L-16 -38H17L22 -29V-14Z',p[1]);
   if(!back){
    oval(c,0,-21,22,10,p[2]);oval(c,-6,-24,11,4,p[3]);
    c.fillStyle=p[3];c.fillRect(-12,-35,24,3);
   }else{c.fillStyle=p[2];c.fillRect(-21,-24,42,9)}
  }
  c.fillStyle=outline;c.fillRect(-24,-10,side?74:48,8);
  c.fillStyle='#484150';c.fillRect(-21,-10,side?68:42,3);
  c.restore();
 }
 function glove(c,x,y,angle,k){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(k,1);
  fill(c,'M-19 -15H18L23 5Q24 28 9 30H-12Q-22 27 -21 14Q-33 8 -19 -5Z','#ad540c',7);
  fill(c,'M-17 -9H16L19 13L11 24H-12L-18 9Z','#f7a209');
  fill(c,'M-16 4Q-6 -3 16 3L13 15L-9 18L-15 12Z','#ffd52a');
  fill(c,'M-18 -1Q-4 -3 -7 10Q-10 14 -21 13L-25 7Z','#ffbf0b',3);
  fill(c,'M-21 -19L20 -20L21 -8L-21 -6Z','#ffc322',6);
  c.fillStyle='#ffe875';c.fillRect(-17,-17,25,4);c.fillRect(-20,3,7,4);
  c.fillStyle='#de8106';c.fillRect(6,13,3,9);c.fillRect(-2,14,3,9);c.restore();
 }
 function torso(c,x,y,side,back,suit,woman,flip){
  const p=suits[suit],w=side?38:woman?46:51;
  c.save();c.translate(x,y);c.scale(w/49,1);
  const seam='M-48 -8L-43 -29L-49 -60L-57 -68Q-46 -88 -20 -91H22Q48 -88 57 -68L47 -57L43 -28L49 -8Q13 3 -48 -8Z';
  fill(c,seam,p[1],8);
  c.save();c.clip(new Path2D(seam));
  fill(c,'M-49 -69Q0 -91 42 -70L32 -38L37 -23L10 -15H-40L-33 -27Z',p[2]);
  fill(c,'M-47 -65L-28 -81L-8 -75L-28 -66L-34 -42Z',p[3]);
  fill(c,'M-44 -35L-15 -22L-38 -25L-4 -13H-43ZM45 -43L17 -26L40 -32L25 -16L44 -21Z',p[1]);
  fill(c,'M-40 -83Q0 -50 40 -83L28 -93H-37Z',p[0]);
  if(suit==='field'){
   for(const a of [-34,23]){c.fillStyle='#ff8823';c.fillRect(a,-86,11,75);c.fillStyle='#ffda67';c.fillRect(a+3,-85,5,69)}
   c.fillStyle='#fff2bc';c.fillRect(-49,-27,98,8);
  }
  if(!back){
   c.save();if(side)c.translate(24,0);
   fill(c,'M-32 -90L-4 -69L-26 -55ZM32 -90L5 -69L28 -55Z',p[3],5);
   c.fillStyle=p[0];c.fillRect(-3,-69,5,suit==='classic'?25:59);
   c.fillStyle=p[3];c.fillRect(-2,-56,3,4);c.fillRect(-2,-45,3,4);
   if(suit==='marine'){
    fill(c,'M-36 -44H-9V-23L-23 -18L-35 -23Z',p[1],3);
    c.fillStyle=p[3];c.fillRect(-36,-44,27,5);
   }
   c.restore();
  }
  c.restore();
  if(suit==='festive'){
   fill(c,'M-46 -91Q0 -72 44 -92L48 -70Q0 -47 -47 -71Z','#fff2cf',6);
   fill(c,'M-39 -68L-18 -64L-25 -28L-45 -36Z','#ffefc9',5);
   fill(c,'M-42 -48L-23 -41L-25 -36L-44 -43Z','#d74743');
  }
  fill(c,'M-48 -13Q0 -7 48 -13V5Q0 10 -48 5Z','#332639',6);
  for(const i of [-39,31]){c.fillStyle='#575267';c.fillRect(i,-11,8,16)}
  if(!back){
   const buckle=side?23:-15;
   c.fillStyle='#d5cfd1';c.fillRect(buckle,-11,30,18);c.fillStyle='#241d2a';c.fillRect(buckle+5,-6,20,9);
  }
  if(flip)c.scale(-1,1);
  c.drawImage(mark(),back?-17:side?flip?-43:19:7,back?-69:-59,back?34:23,back?43:30);
  c.restore();
 }
 // Sleeves share the yoke color and overlap the torso along the shoulder.
 // Only the outer fold and cuff receive a dark hem.
 function arm(c,k,sx,sy,ex,ey,hx,hy,suit,tone,front){
  const p=suits[suit],a=Math.atan2(sx-ex,ey-sy),b=Math.atan2(ex-hx,hy-ey);
  const upper=Math.hypot(ex-sx,ey-sy),lower=Math.hypot(hx-ex,hy-ey);
  const cloth=suit==='classic'?tones[tone]:p;
  c.save();c.translate(ex,ey);c.rotate(b);
  c.scale(1,lower/45);
  fill(c,'M-17 -5Q-19 13 -15 44H15Q20 21 16 -4Z',cloth[1],7);
  fill(c,'M-13 3L9 5L8 37L-13 37Z',cloth[2]);fill(c,'M-12 8H-6L-8 34H-13Z',cloth[3]);
  c.restore();
  c.save();c.translate(sx,sy);c.rotate(a);c.scale(k,upper/44);
  fill(c,'M-22 3Q-19 -22 2 -19Q20 -18 23 9L21 43H-18L-21 24Z',p[1],7);
  fill(c,'M-21 4Q-16 -20 3 -16Q17 -12 18 8L13 24L-10 30L-14 15Z',p[2]);
  fill(c,'M-9 -10Q10 -20 15 5L9 13L6 0Z',p[3]);
  fill(c,'M-19 25L2 31L-11 34L17 37L-16 42Z',p[0]);
  fill(c,'M-21 33L22 30L23 44L-21 47Z',suit==='marine'?'#bacddd':p[3],5);
  fill(c,'M-20 35L-9 34L-9 45L-19 46Z',p[1]);
  if(front){
   fill(c,'M-29 1Q-17 -17 -4 -17L-5 -5L-15 19L-23 18Z',p[2]);
   fill(c,'M-17 18L-8 7L-18 28L-21 31Z',p[1]);
  }
  c.restore();glove(c,hx,hy,b,k);
 }
 function locks(c,model,side,sway){
  const braid=model.hair==='braid',curl=model.hair==='curl';
  const p=braid?['#421d21','#84351c','#bf5321','#f5963e']:curl?['#170f22','#302338','#51364b','#865262']:hair;
  c.save();c.translate(side?-59:0,side?-37:-26);c.rotate(sway+(side ? .38:0));
  if(curl){
   for(const [x,y,r] of [[-20,5,22],[4,11,26],[-24,30,22],[0,40,24],[15,19,17],[-9,21,21]]){
    oval(c,x,y,r,r,p[0]);oval(c,x-2,y-3,r-4,r-5,p[1]);oval(c,x-5,y-9,r*.51,r*.39,p[2]);
    oval(c,x-7,y-12,r*.26,r*.13,p[3]);
   }
  }else if(braid){
   for(let i=0;i<6;i++){
    const x=(i%2?1:-1)*5,y=i*14;
    oval(c,x,y,19-i,17,p[0]);oval(c,x,y-2,15-i,13,p[1]);oval(c,x-4,y-4,9-i,6,p[2]);
   }
   fill(c,'M-6 76L-15 103L10 97L6 75Z',p[2],5);c.fillStyle='#ffca3e';c.fillRect(-12,73,23,9);
  }else{
   fill(c,'M-18 -4Q-43 24 -31 63L-41 87Q21 92 25 47Q22 15 13 0Z',p[0],6);
   fill(c,'M-14 4Q-32 24 -23 66L-32 80Q16 77 18 41L7 5Z',p[1]);
   fill(c,'M-7 8Q-27 32 -15 63L-4 39L-5 69Q16 51 0 14Z',p[2]);
   fill(c,'M-13 22L-19 40L-14 45L-8 26Z',p[3]);
   c.fillStyle='#f8bc29';c.fillRect(-18,0,35,10);
  }
  c.restore();
 }
 function draw(c,style,dir,action,phase,time,bend=0,reduced=false,mix=1){
  const side=dir==='right'||dir==='left',back=dir==='up',flip=dir==='left';
  const woman=style.sex==='woman',model=people[style.sex][style.model||0];
  const dance=action==='dance',run=action==='run',moving=run||action==='walk';
  const a=phase*2*PI,b=time*PI*2,step=moving?sin(a):0;
  const groove=dance&&!reduced?sin(b)*mix:0,beat=dance&&!reduced?cos(b*2+.52)*mix:0;
  const crouch=bend*(side ? .9:.85);
  const hipX=side?-24*crouch+groove*13:groove*21;
  const hipY=298+76*crouch+(dance?25*mix+beat*13:0)-(run?17:8)*step*step;
  const chestX=hipX+(side?32*crouch+(run?15:0):step*4)-groove*14+(dance&&!reduced?cos(b)*5*mix:0);
  const chestY=hipY+(moving||reduced?0:2*sin(time*3));
  const pants=fabrics[style.pants]||fabrics.navy,boots=leather[style.boots]||leather.graphite;
  c.save();c.lineJoin='round';c.translate(0,-442);
  if(flip)c.scale(-1,1);
  function lower(k){
   const stride=k*step,lift=moving?max(0,k*cos(a))**1.6*(run?50:25)*(1-.56*crouch):0;
   const footX=side?stride*(run?64:48)*(1-.46*crouch)+k*(13*crouch+6):k*(27+16*crouch+(dance?16*mix:0));
   const sole=440-lift-(side?0:10*max(0,-stride))-(dance?max(0,k*groove)*14:0);
   const thigh=hipX+(side?0:k*23);
   const knee=(thigh+footX)/2+(side?75*crouch+lift*1.18+(dance?35*mix:0):k*(32*crouch+(dance?15*mix:0)));
   const y=(hipY+sole-29)/2-22*crouch;
   leg(c,thigh,hipY,knee,y,footX,sole-44,pants,side,k);
   shoe(c,footX,sole,side,side?lift*.009:0,back,boots);
  }
  function upper(k){
   const sx=chestX+(side?-7:k*(woman?43:47)),sy=chestY-63;
   const swing=-step*k;
   const reach=side?swing*(run?65:46)+(run?26:6)+crouch*49:k*(29+step*step*8);
   const ex=sx+(side?reach*.68-17:k*22),ey=sy+38-step*step*8-(dance?13*mix:0);
   const hx=sx+reach+(dance?k*26*mix:0);
   const hy=sy+83-(side?step*step*(run?32:17)+(run?23:0):max(0,swing)*(run?63:33))-crouch*51-(dance?56*mix+k*groove*36:0);
   arm(c,k,sx,sy,ex,ey,hx,hy,style.suit,model.tone,!side);
  }
  const near=side?1:step>0?1:-1;
  if(side)upper(-1);
  lower(-near);lower(near);
  oval(c,hipX,hipY+5,side?34:48,17,pants[1]);
  c.fillStyle=outline;c.fillRect(chestX-22,chestY-121,44,44);
  c.fillStyle=tones[model.tone][1];c.fillRect(chestX-18,chestY-121,36,41);
  torso(c,chestX,chestY,side,back,style.suit,woman,flip);
  if(!side)upper(-1);
  upper(1);
  c.translate(chestX+(side?8*crouch:0),chestY-114);
  c.rotate((side?(run ? .095:.05*crouch):step*.025)+groove*.095);
  const sway=(moving?sin(a-.58)*.24:0)+groove*.33+(reduced?0:.043*sin(time*3));
  if(woman&&!side&&!back){
   c.save();c.translate(-55,-24);c.scale(.7,.68);
   locks(c,model,false,sway*.63+.26);
   c.restore();
  }
  if(woman&&side)locks(c,model,true,sway);
  if(flip)c.scale(-1,1);
  const blink=reduced?1:abs((time+model.tone*.32)%4.2-.18);
  c.drawImage(face(dir,model,blink<.045?2:blink<.092?1:0,dance||run),-162,-189);
  if(woman&&back)locks(c,model,false,sway);
  c.restore();
 }
 return {clean,validName,draw,people};
})();
