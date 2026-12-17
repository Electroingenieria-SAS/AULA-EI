/* V77.1 — original pixel-art cut-paper guide sprites. Render once, reuse on canvas. */
const PacoKraft=(()=>{
 const palette={guide:['#4b3825','#a57b49','#d3ab6c','#f6dc9c','#fff0c7','#9d6936'],walk:['#173e45','#407e7c','#87bdb4','#c3e6cf','#f3fff0','#396d6b'],blocked:['#643c36','#9e5e4d','#d39079','#f4c5aa','#fff0d4','#9a5043']};
 const cache=new Map();
 function sprite(kind,tone='guide'){
  const key=kind+':'+tone;if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');c.width=32;c.height=32;const g=c.getContext('2d');g.imageSmoothingEnabled=false;
  const [dark,side,mid,light,shine,ink]=palette[tone]||palette.guide;
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)};
  // Integer pixels, layered board edges, paper flecks, no blurred source art.
  const poly=(rows,col,dy=0)=>{g.fillStyle=col;for(const [y,x,w] of rows)g.fillRect(x,y+dy,w,1)};
  const arrow=[[7,17,3],[8,17,5],[9,17,7],[10,17,9],[11,17,10],[12,4,24],[13,4,25],[14,4,26],[15,4,27],[16,4,27],[17,4,26],[18,4,25],[19,4,24],[20,17,10],[21,17,9],[22,17,7],[23,17,5],[24,17,3]];
  const diamond=Array.from({length:23},(_,i)=>[3+i,16-Math.min(i,22-i),1+2*Math.min(i,22-i)]);
  const board=Array.from({length:22},(_,i)=>[3+i,i<2||i>19?7:4,i<2||i>19?18:24]);
  const shape=kind==='arrow'?arrow:kind==='badge'?board:diamond;
  poly(shape,'#18213270',3);poly(shape,dark,2);poly(shape,side,1);poly(shape,mid);
  g.save();g.globalCompositeOperation='source-atop';
  for(const [y,x,w] of shape){rect(x,y,w,1,y%5===0?light:mid);if(w>5){rect(x+1,y,1,1,light);rect(x+w-2,y,1,1,side)}}
  for(let i=0;i<19;i++){const x=(i*17+7)%27+2,y=(i*13+5)%25+3;if(shape.some(([sy,sx,w])=>sy===y&&x>=sx+2&&x<sx+w-2))rect(x,y,1,1,i%3?light:side)}
  g.restore();
  if(kind==='arrow'){rect(7,14,12,3,ink);rect(18,12,3,7,ink);rect(21,14,3,3,ink);rect(7,13,10,1,shine)}
  else if(kind==='badge'){rect(7,6,18,15,dark);rect(8,7,16,13,'#203b50');rect(8,7,16,1,'#55728a');rect(13,10,6,2,shine);rect(15,12,2,4,shine);rect(15,18,2,2,shine);rect(13,25,6,2,side);rect(15,27,2,2,dark)}
  else if(kind==='stop'){rect(11,10,3,3,dark);rect(18,10,3,3,dark);rect(14,13,4,4,dark);rect(11,17,3,3,dark);rect(18,17,3,3,dark)}
  else{rect(12,11,8,8,dark);rect(13,12,6,6,shine);rect(15,14,2,2,ink)}
  cache.set(key,c);return c;
 }
 function draw(c,kind,tone,x,y,size,angle=0,flat=1,alpha=1){
  c.save();c.translate(x,y);c.scale(1,flat);c.rotate(angle);c.imageSmoothingEnabled=false;c.globalAlpha*=alpha;c.drawImage(sprite(kind,tone),-size/2,-size/2,size,size);c.restore();
 }
 function trail(c,m,tone,phase=0){
  const pulse=.83+.13*Math.sin(phase*3-m.distance*.045);
  draw(c,'arrow',tone,m.x,m.y,24,m.angle,.66,pulse);
 }
 function anchor(c,x,y,tone='guide',phase=0){
  c.save();c.translate(x,y);c.scale(1,.56);
  c.fillStyle='#10233445';c.fillRect(-17,-9,34,21);
  c.strokeStyle=tone==='blocked'?'#f4b7a0':tone==='walk'?'#c5f0df':'#ffdfa2';c.lineWidth=1.8;
  const d=16+2*Math.sin(phase);c.beginPath();c.moveTo(-d,-5);c.lineTo(-d,-d);c.lineTo(-5,-d);c.moveTo(5,-d);c.lineTo(d,-d);c.lineTo(d,-5);c.moveTo(d,5);c.lineTo(d,d);c.lineTo(5,d);c.moveTo(-5,d);c.lineTo(-d,d);c.lineTo(-d,5);c.stroke();
  c.restore();draw(c,tone==='blocked'?'stop':'point',tone,x,y,24,0,.65,1);
 }
 function badge(c,x,y,label){
  draw(c,'badge','guide',x,y,36);
  c.save();c.fillStyle='#203b50';c.fillRect(x-8,y-8,16,12);c.fillStyle='#fff0c7';c.font='bold 12px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(String(label),x,y-2);c.restore();
 }
 return Object.freeze({sprite,draw,trail,anchor,badge});
})();
