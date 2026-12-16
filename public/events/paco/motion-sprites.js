/* PACO V53. Whole drawings in gait order. V51 dance poses are unchanged. */
const PacoMotion=(()=>{
 const atlas=new Image(),parts=new WeakMap(),frames=12,walk=new Image();
 async function prepare(){
  atlas.src='./assets/motion-v51.webp';
  walk.src="./assets/walk-v53.webp";
  await Promise.all([atlas.decode(),walk.decode()]);
  if(walk.width!==220*frames||walk.height!==660)throw Error("Atlas de pasos PACO inválido");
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
 // Each row is a complete cycle: contact, weight transfer, passing and
 // recovery on alternate feet. Use the same drawing for the opposite view.
 const stride=()=>264;
 const bob=[0,-3,-2,1,4,3];
 const sheets=new Map();
 function sheet(img,variant,row){
  if(sheets.has(img))return sheets.get(img);
  const out=document.createElement('canvas');out.width=272*frames;out.height=362;
  const g=out.getContext('2d');
  const side=row===0,back=row===2;
  // Register the original portrait once per drawing. Keep the same cap,
  // hairstyle, facial features and backpack badge on every frame.
  const woman=variant>=10;
  const sideTail=variant===12?'L106 141L86 149L74 166L56 186H0':variant===10?'L100 141L85 146L72 164H0':'H0';
  const rearTail=variant===12?'L100 183L80 194L53 204H0':variant===10?'L119 173L88 188L90 154H0':'L96 153H0';
  const portrait=side?'M0 0H272V142H154L149 146L123 141'+sideTail+'Z':
   back?'M0 0H272V153H168L159 170L171 190V240H102V190L112 170L105 155'+rearTail+'Z':
   woman?'M0 0H272V193H200L180 158L160 152L147 157H121L110 153L88 159L70 186H0Z':
   'M0 0H272V151H160L146 157H123L111 151H0Z';
  for(let i=0;i<frames;i++){
   g.save();g.translate(i*272+136,340);
   g.save();
   if(side){
    const y=-200-bob[i%6];
    const outline=new Path2D();
    outline.moveTo(-110,0);outline.lineTo(-110,y);outline.lineTo(17,y);
    outline.lineTo(24,y+10);outline.lineTo(110,y+10);outline.lineTo(110,0);outline.closePath();
    g.clip(outline);
   }
   g.drawImage(walk,i*220,row*220,220,220,-110,-213,220,220);
   g.restore();
   g.translate(-136,-339-bob[i%6]);
   piece(g,img,portrait,0,0,272,back?241:195);
   g.restore();
  }
  // Bound decoded animation storage when switching outfits in the preview.
  if(sheets.size>=6)sheets.delete(sheets.keys().next().value);
  sheets.set(img,out);return out;
 }
 function draw(c,img,variant,d,action,phase,time,h){
  c.save();c.imageSmoothingEnabled=true;c.scale(h/326,h/326);
  if(action==='dance')dance(c,img,variant>=10,time);
  else{
   const row=d==='up'?2:d==='down'?1:0;
   const frame=Math.floor((phase-Math.floor(phase))*frames+.5)%frames;
   if(d==='left')c.scale(-1,1);
   c.drawImage(sheet(img,variant,row),272*frame,0,272,362,-136,-340,272,362);
  }
  c.restore();return true;
 }
 return Object.freeze({prepare,draw,frames,stride});
})();
