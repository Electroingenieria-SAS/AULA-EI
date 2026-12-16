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
 // A cycle contains two steps. Distances are measured in the 326-unit art space.
 const stride=running=>running?304:244;
 const tau=2*Math.PI,ink='#100e21';
 function foot(t,running){
  const length=stride(running),u=Math.max(0,2*t-1);
  // Match velocity on both sides of toe-off and heel strike. The planted
  // foot travels exactly opposite the root. The free heel rises first.
  const roll=Math.sin(u*Math.PI);
  const x=length*(.25-t+u*u*(3-2*u));
  const lift=roll*roll*(running?44:30)*(1+.35*Math.cos(u*Math.PI));
  const pitch=roll*roll*(.21+.57*Math.cos(u*Math.PI));
  return {x,lift,pitch};
 }
 function shape(c,path,fill,line=0,color=ink){
  const p=new Path2D(path);c.fillStyle=fill;c.fill(p);
  if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke(p)}
 }
 function shade(c,x,y,X,Y,...colors){
  const g=c.createLinearGradient(x,y,X,Y);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 }
 // Draw a single continuous outline around a bent limb. Both edges pass
 // through the same joint, with an uninterrupted fabric highlight.
 function limb(c,x,y,k,l,a,b,r,w,end,colors,edge=ink){
  const norm=(dx,dy,size)=>{const m=size/Math.hypot(dx,dy);return [dy*m,-dx*m]};
  const [rx,ry]=norm(k-x,l-y,r),[wx,wy]=norm(a-x,b-y,w),[ex,ey]=norm(a-k,b-l,end);
  const p=new Path2D();
  for(const s of [1,-1]){
   const X=x+s*rx,Y=y+s*ry,K=k+s*wx,L=l+s*wy,A=a+s*ex,B=b+s*ey;
   if(s===1){
    p.moveTo(X,Y);p.quadraticCurveTo(K,L,(K*2+A)/3,(L*2+B)/3);p.lineTo(A,B);
    p.quadraticCurveTo(a+ey*-0.6,b+ex*.6,a-ex,b-ey);
   }else{
    p.lineTo((K*2+A)/3,(L*2+B)/3);p.quadraticCurveTo(K,L,X,Y);
    p.quadraticCurveTo(x+ry*1.35,y-rx*1.35,x+rx,y+ry);
   }
  }
  p.closePath();c.fillStyle=shade(c,k-wx,l-wy,k+wx,l+wy,...colors);
  c.fill(p);c.strokeStyle=edge;c.lineWidth=3.7;c.stroke(p);
 }
 const denim=['#182041','#2d3e70','#3a5188','#233159'];
 const shadow=['#10142c','#202c51','#293966','#121934'];
 function pocket(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);
  shape(c,'M-14 -11H14V10Q13 16 8 16H-9Q-14 16 -14 11Z',shade(c,0,-8,0,17,'#162345','#43588e','#243256'),3);
  shape(c,'M-15 -12H15V-3L12 0H-13L-15 -2Z','#41598c',2.8);
  c.fillStyle='#ffda6d';c.fillRect(-1.7,-7,3.4,3.4);c.restore();
 }
 function arm(c,x,y,dx,dy,far,side){
  const k=x+dx*.42-(side?9:0),l=y+dy*.53,a=x+dx,b=y+dy;
  const skin=far?['#963f2b','#e38850','#ffc083','#c76c43']:['#bc5c36','#ffac6d','#ffce91','#f3985f'];
  limb(c,x,y,k,l,a,b,14,15,12,skin);
  c.save();c.translate(a,b);c.rotate(-Math.atan2(dx,dy)*.6);
  shape(c,'M-12 -7Q-21 6 -12 13Q-6 18 0 16Q9 18 13 10Q20 6 14 -5L12 -7',shade(c,-15,3,14,-5,...skin),3.7);
  shape(c,'M6 7Q0 4 5 -3Q3 4 11 5Z','#ad5133');c.restore();
  c.save();c.translate(x,y);c.rotate(-Math.atan2(k-x,l-y));
  shape(c,'M-18 22L-18 3Q-17 -16 0 -16Q17 -16 18 3L18 22Q0 17 -18 22Z',shade(c,-18,0,19,0,'#141831','#354881','#24315d','#141834'),4);
  shape(c,'M-19 16Q0 11 19 16V26Q0 21 -19 26Z',shade(c,-18,0,19,0,'#b87618','#ffe35a','#efb217'),3.5);
  c.restore();
 }
 function profile(c,img,t,run){
  const sway=Math.cos(t*tau),hip=-105+5*Math.sin(2*tau*t+.65);
  function leg(p,far){
   const {x,lift,pitch}=foot(p,run);
   const ankle=-26-Math.max(lift,44*Math.sin(pitch),-22*Math.sin(pitch)),offset=far?-4:4;
   // Knee travels forward in the passing pose, before the shoe swings through.
   const bend=8+lift*.82+9*Math.sin(p*tau)**2;
   const k=(x+offset)*.5+bend,l=(hip+ankle)*.5-4;
   limb(c,offset,hip-4,k,l,x,ankle,23,24,20,far?shadow:denim);
   c.save();c.translate(x,ankle);c.rotate(-Math.atan2(x-k,ankle-l));
   shape(c,'M-17 -15Q0 -19 16 -13L13 -10Q2 -14 -17 -15',far?'#151e3d':'#233460');c.restore();
   if(!far)pocket(c,k*.66+6,hip+24,-Math.atan2(k-offset,l-hip));
   c.save();c.translate(x,ankle);c.rotate(pitch);
   shape(c,'M-20 -6Q-2 -2 18 -7L19 1Q3 7 -20 3Z',far?'#1c284b':'#2a3b6f',2.6);
   // Original flat shoe in the passing pose, pivoted about its ankle.
   c.translate(-393,-313);
   piece(c,img,'M379 308H418L440 316V339H371V321Z',370,308,70,31);
   c.restore();
  }
  const swing=(run?51:42)*Math.cos(t*tau-.09);
  arm(c,12,hip-57,swing+9,69-Math.abs(swing)*.35,true,true);
  leg((t+.5)%1,true);leg(t,false);
  c.save();c.translate(sway*1.7,hip);c.rotate(run?.065:.015);
  shape(c,'M-26 -68Q-53 -58 -49 -8Q-46 1 -22 -8L-8 -54Z',shade(c,-51,-51,-21,-39,'#40252a','#74473b','#35212b'),4);
  shape(c,'M-15 -81L14 -84Q34 -65 29 -33L30 -6Q21 4 -24 -2L-30 -49Z',shade(c,-22,-50,30,-34,'#10142e','#293966','#273560','#151a39'),4);
  shape(c,'M-8 -20Q14 -11 29 -23L28 -16Q14 -7 -8 -20','#1a2146');
  shape(c,'M-10 -80L18 -76L15 -67Z','#fdc344',2);
  c.translate(-136,-227);
  piece(c,img,'M0 0H272V143H156L153 150L125 144L120 149L107 161L94 188L84 227H60V186H0Z',0,0,272,230);
  shape(c,'M99 156Q117 127 143 151Q167 178 125 216L110 218L117 206Q154 156 122 153L103 166Z',shade(c,106,146,138,201,'#956353','#382231','#6b443d'),3.8);
  c.restore();
  arm(c,-11,hip-58,10-swing,68-Math.abs(swing)*.29,false,true);
 }
 function frontal(c,img,rear,t,run){
  const swing=Math.cos(t*tau),shift=4*Math.sin(t*tau),hip=-109+4*Math.sin(2*tau*t+.75);
  // In the rear view the actor's right foot appears on screen right.
  const facing=rear?-1:1;
  function leg(sign){
   const p=sign===1?t:(t+.5)%1,{lift,x}=foot(p,run);
   const depth=facing*x/stride(run)*4;
   const h=hip+7,a=sign*22,b=-25-lift*.68;
   const k=sign*(21+lift*.1)+shift*.5;
   limb(c,sign*18+shift,h-10,k,(h+b)/2,a,b,21,24,20,depth<0?shadow:denim);
   pocket(c,sign*32+shift*.75,h+23-lift*.27,sign*.035);
   c.save();c.translate(a,b);
   shape(c,'M-20 -8Q0 -4 20 -8L20 1Q0 6 -20 1Z','#2b3c6a',2.5);
   const sole=rear?lift/(run?44:30):Math.max(0,depth);
   const top=-6-sole*4;
   shape(c,'M-21 17Q-21 '+top+' 0 '+top+'Q21 '+top+' 21 17V20Q20 23 14 23H-14Q-21 23 -21 17Z',shade(c,0,top,0,23,'#182248','#303f72','#fdfaff','#cfcbdf'),4);
   shape(c,'M-19 14Q0 7 19 14V18Q0 21 -19 18Z','#fcfaff');
   if(sole>.02){
    const y=21-sole*19;
    shape(c,'M-16 21Q-16 '+y+' 0 '+y+'Q16 '+y+' 16 21Z',shade(c,0,y,0,22,'#604e5d','#241e2a'),1.7);
   }
   if(sole>.38){
    c.fillStyle='#685866';
    for(let i=0;i<3;i++)c.fillRect(-10,19-i*sole*4,20,1.5);
   }
   c.restore();
  }
  shape(c,'M-35 '+(hip-8)+'h70v26h-70Z','#192447');
  leg(swing*facing>0?-1:1);leg(swing*facing>0?1:-1);
  function sleeve(sign){
   const advance=-sign*facing*Math.cos(t*tau-.15);
   arm(c,sign*43+shift,hip-57,sign*(12+7*advance),65-13*advance*advance-5*advance,false,false);
  }
  c.fillStyle='#191d40';c.fillRect(shift-44,hip-58,88,35);
  sleeve(-1);sleeve(1);
  c.save();c.translate(shift,hip);c.rotate(.033*swing);c.translate(-136,-228);
  const mask=rear?'M0 0H272V152H174L164 169L176 207V248H96V207L107 169L97 152H0Z':
   'M0 0H272V190H199L188 160L175 154L173 181L168 209L172 231H100L104 209L98 180L95 154L76 154L65 184H0Z';
  piece(c,img,mask,0,0,272,251);c.restore();

 }
 function draw(c,img,woman,d,action,phase,time,h){
  c.save();c.imageSmoothingEnabled=true;c.scale(h/326,h/326);
  if(action==='dance')dance(c,img,woman,time);
  else{
   c.lineJoin='round';c.lineCap='round';
   const t=phase-Math.floor(phase),running=action==='run';
   if(d==='left')c.scale(-1,1);
   if(d==='right'||d==='left')profile(c,img,t,running);
   else frontal(c,img,d==='up',t,running);
  }
  c.restore();return true;
 }
 return Object.freeze({prepare,draw,frames,stride});
})();
