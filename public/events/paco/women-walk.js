// Build four-frame companion sheets once, on the same 272 × 362 grid as V49.
// Front poses are the supplied original drawings. The shared uniform, stride,
// cap and backpack come directly from the approved directional sheets.
const PacoWomenWalk=(()=>{
 const names=['Mujer · gafas','Mujer · flequillo','Mujer · coleta'];
 const W=272,H=362;
 function sheet(){
  const c=document.createElement('canvas');c.width=4*W;c.height=H;return c;
 }
 const dark='#180f15',shade='#33191b',brown='#512b25',shine='#794534';
 function shape(c,d,color=shade,line=0){
  const p=new Path2D(d);
  if(line){c.lineJoin='round';c.strokeStyle=dark;c.lineWidth=line;c.stroke(p)}
  c.fillStyle=color;c.fill(p);
 }
 // Secondary motion trails the contact foot. Coordinates are local to the hair tie.
 function tail(c,x,y,frame,short){
  c.save();c.translate(x,y);
  c.rotate([-.04,.095,.035,-.115][frame]);
  if(short)c.scale(.67,.78);
  shape(c,'M2 0C-29 -16 -66 1 -57 33C-50 53 -35 62 -49 73Q-26 76 -16 56C-4 36 -28 30 -1 18Z',shade,7);
  shape(c,'M-3 3C-42 -10 -61 14 -49 34Q-29 53 -41 66C-14 54 -38 35 -27 20Q-17 10 -4 13Z',brown);
  shape(c,'M-15 3Q-51 2 -50 29Q-43 9 -18 10ZM-43 34Q-27 48 -37 60Q-24 51 -43 34',shine);
  shape(c,'M-12 10Q-38 16 -21 40Q-11 57 -29 64Q-6 63 -12 40Q-26 21 -6 17Z',brown,4);
  shape(c,'M-2 -3Q-15 4 -9 20L-3 22L5 3Z','#f1a210',4);
  shape(c,'M-6 0L-10 9L-6 7L-2 2Z','#ffe971');
  c.restore();
 }
 function profile(c,id){
  // The glasses sheet is registered eight pixels further left.
  c.save();if(id===0)c.translate(-8,0);
  if(id===1){
   shape(c,'M87 94L119 78L146 83L140 110Q115 100 127 132L132 149Q105 163 80 149Q71 145 81 121Z',shade,6);
   shape(c,'M88 98L111 87Q95 128 107 150Q76 153 82 132Z',brown);
   shape(c,'M93 96Q84 122 87 139L92 135L97 106L102 96ZM103 102Q99 123 105 143L107 126L108 100Z',shine);
   shape(c,'M140 81L179 77L177 89L166 88L163 84L161 90L149 90L146 111L140 108Z',brown,4);
   shape(c,'M142 93Q141 138 148 144L142 148Q132 137 135 101Z',shade,3);
  }else{
   shape(c,'M86 93Q119 76 147 81Q120 106 105 101Q85 112 101 127Q79 124 86 93Z',brown,5);
   shape(c,'M92 96L130 83Q113 95 92 102Z',shine);
   shape(c,'M107 112Q96 115 107 133Q114 144 103 148Q120 145 113 132Q105 120 111 115Z',brown,4);
   shape(c,'M127 79L160 80Q145 96 125 99L134 93L116 96Z',brown,4);
   shape(c,'M130 87L148 82L137 90Z',shine);
  }
  shape(c,'M158 98L151 92L157 93L154 88L162 93Q170 88 175 97Q166 91 158 99Z',dark);
  c.fillStyle='#ed855176';c.beginPath();c.ellipse(153,115,6,2,0,0,Math.PI*2);c.fill();
  c.restore();
 }
 function rear(c,id,f){
  const x=[0,1,0,-1][f];
  c.save();c.translate(x,0);
  if(id===1){
   shape(c,'M78 110Q136 133 193 110Q194 130 199 148Q196 166 173 161Q130 169 87 160Q67 157 75 136Z',shade,6);
   shape(c,'M83 115Q135 138 188 115L194 150Q142 169 79 151Z',brown);
   for(const i of [86,102,130,156,176]){
    c.save();c.translate(i,i===86||i===176?121:128);
    c.rotate((132-i)*.003);
    shape(c,'M0 0Q-3 17 4 26Q2 15 5 9L6 17L6 3Z','#6b382b');
    shape(c,'M-4 4Q-10 25 -2 30Q-6 19 -4 4Z',shade);c.restore();
   }
  }else{
   shape(c,'M81 109Q139 130 189 108Q187 135 155 150L120 149Q89 140 81 109Z',shade,5);
   shape(c,'M88 115L119 126L106 120Q143 131 183 115Q167 138 143 140L106 132Z',brown);
   shape(c,'M97 122L126 131L112 130L134 141Z',shine);
   tail(c,id===0?122:101,121,f,id===0);
  }
  c.restore();
 }
 function directions(id,right,up){
  const side=sheet(),rearView=sheet(),c=side.getContext('2d'),r=rearView.getContext('2d');
  for(let f=0;f<4;f++){
   c.save();r.save();c.translate(f*W,0);r.translate(f*W,0);
   if(id!==1)tail(c,id===0?85:91,100,f,id===0);
   c.drawImage(right,f*W,0,W,H,0,0,W,H);profile(c,id);
   r.drawImage(up,f*W,0,W,H,0,0,W,H);rear(r,id,f);
   c.restore();r.restore();
  }
  return {right:side,up:rearView};
 }
 async function front(id){
  const source=new Image();source.src='./assets/player-v50/0'+(id+1)+'-image.webp';
  await source.decode();
  if(source.width!==2048||source.height!==682)throw Error('Hoja femenina inválida');
  const canvas=sheet(),c=canvas.getContext('2d',{willReadFrequently:true});
  c.imageSmoothingQuality='high';
  // Align hat centre and grounded shoe, leaving room for the outward swing.
  for(let f=0;f<4;f++)c.drawImage(source,f*512+52,0,408,682,f*W+28,5,216,361);
  const im=c.getImageData(0,0,canvas.width,H),a=im.data;
  // Keep the connected silhouette; detached compression flecks must not affect feet.
  const seen=new Uint8Array(a.length/4),queue=new Int32Array(seen.length);
  let n=0;
  for(let f=0;f<4;f++){const p=100*canvas.width+f*W+136;queue[n++]=p;seen[p]=1}
  function visit(i){if(!seen[i]&&a[4*i+3]>12){seen[i]=1;queue[n++]=i}}
  for(let i=0;i<n;i++){const j=queue[i];visit(j-1);visit(j+1);visit(j-canvas.width);visit(j+canvas.width)}
  for(let j=0;j<seen.length;j++)if(!seen[j])a[4*j+3]=0;
  c.putImageData(im,0,0);
  return canvas;
 }
 return {names,front,directions};
})();
