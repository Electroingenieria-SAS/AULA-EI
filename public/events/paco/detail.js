// Static scenery only. Everything stays in map coordinates, including material
// grain and edge highlights. The animated layers and actors remain separate.
const PacoDetail=(()=>{
 const size=128,tiles=new Map();
 let input,base,samples,width,height,density;
 function reset(){
  for(const t of tiles.values())t.width=1;
  tiles.clear();input=null;samples=null;base=null;
 }
 function source(plate,w,h,d,campus){
  reset();input=plate;width=w;height=h;density=d;
  // Retain the light plate's native samples. Avoid a second resampling of
  // the 2x and 3x library artwork.
  const sw=plate.width,sh=plate.height;
  base=document.createElement('canvas');base.width=sw;base.height=sh;
  const c=base.getContext('2d',{willReadFrequently:true});c.drawImage(plate,0,0);
  const image=c.getImageData(0,0,sw,sh),pixels=image.data;
  let prev=new Uint8ClampedArray(pixels);
  const step=4*sw;
  for(let y=1;y<sh-1;y++)for(let i=y*step+4;i<(y+1)*step-4;i+=4){
   // Limit local contrast to avoid bright fringes on lettering and ink.
   const delta=(4*prev[i+1]-prev[i-3]-prev[i+5]-prev[i-step+1]-prev[i+step+1])*.135;
   const gain=Math.max(-11,Math.min(11,delta));
   pixels[i]+=gain;pixels[i+1]+=gain;pixels[i+2]+=gain;
  }
  if(campus){
   // Reconstruct diagonal ink edges once, in native art coordinates. Each
   // quarter-pixel follows a pair of similar neighbours, never across a line.
   const fine=c.createImageData(sw*2,sh*2),out=fine.data;
   for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
    const i=y*step+4*x;
    for(let q=0;q<4;q++){
     const u=q&1,v=q>>1,j=(2*y+v)*step*2+4*(2*x+u);
     const a=i+(u?x<sw-1?4:0:x?-4:0),b=i+(v?y<sh-1?step:0:y?-step:0);
     const gap=Math.abs(pixels[a]-pixels[b])+Math.abs(pixels[a+1]-pixels[b+1])+Math.abs(pixels[a+2]-pixels[b+2]);
     const weight=.24*Math.max(0,1-gap/86);
     for(let k=0;k<3;k++)out[j+k]=pixels[i+k]+weight*(pixels[a+k]+pixels[b+k]-2*pixels[i+k]);
     out[j+3]=255;
    }
   }
   base.width=sw*2;base.height=sh*2;c.putImageData(fine,0,0);
   return;
  }
  c.putImageData(image,0,0);
  if(sw===w&&sh===h)samples=pixels;
  else{
   const thumb=document.createElement('canvas');thumb.width=w;thumb.height=h;
   const g=thumb.getContext('2d');g.drawImage(base,0,0,w,h);samples=g.getImageData(0,0,w,h).data;
  }
 }
 function tile(x,y,scene){
  const d=density,pad=2*d,side=size*d;
  const t=document.createElement('canvas');t.width=t.height=side+2*pad;
  const c=t.getContext('2d',{alpha:false});
  // Extra edge samples keep adjacent tiles identical along a fractional zoom.
  c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  const sx=base.width/width,sy=base.height/height;
  const args=[base,(x-2)*sx,(y-2)*sy,(size+4)*sx,(size+4)*sy,0,0,t.width,t.height];
  c.drawImage(...args);
  c.imageSmoothingEnabled=false;c.globalAlpha=.24;c.drawImage(...args);c.globalAlpha=1;
  const office=scene.startsWith('office');
  const workshop=scene==='warehouse'||scene==='workshop';
  // Classify the local painted surface rather than painting over the whole
  // view. A pair of adjacent light and dark strokes describes a bevel.
  for(let j=-2;j<size+2;j++)for(let i=-2;i<size+2;i++){
   const X=x+i,Y=y+j;
   if(X<=0||Y<=0||X>=width-1||Y>=height-1)continue;
   const at=4*(Y*width+X),r=samples[at],g=samples[at+1],b=samples[at+2];
   if(g<28||g>243)continue;
   const dx=samples[at+5]-samples[at-3],dy=samples[at+4*width+1]-samples[at-4*width+1];
   const contrast=Math.abs(dx)+Math.abs(dy);
   let h=Math.imul(X,73856093)^Math.imul(Y,19349663);h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;
   const ox=(i+2)*d,oy=(j+2)*d;
   if(contrast>60){
    if(contrast<180&&(dx+dy)>34){
     c.fillStyle='rgba(255,239,190,.105)';
     if(Math.abs(dx)>Math.abs(dy))c.fillRect(ox+d-1,oy,1,d);
     else c.fillRect(ox,oy+d-1,d,1);
    }
    continue;
   }
   if(h%8>1)continue;
   const px=ox+(h>>>8)%d,py=oy+(h>>>16)%d;
   if(g>r*1.05&&g>b*1.2){
    // Grass and leaves.
    c.fillStyle='#10362342';c.fillRect(px,py,1,d);
    c.fillStyle='#e6ff8e52';c.fillRect(px+1,py-1,1,d-1);c.fillRect(px+2,py-2,1,1);
   }else if(r>g+18&&g>b+9){
    // Short, broken wood fibres and warm metallic edges.
    const length=1+(h>>>11)%(d*2);
    c.fillStyle='#35152225';c.fillRect(px,py,length,1);
    c.fillStyle='#ffda8830';c.fillRect(px,py-1,Math.ceil(length*.6),1);
   }else if(b>r+23&&g>r+10){
    c.fillStyle='#ccf6ff29';c.fillRect(px,py,1,1);
    if(office||workshop)c.fillRect(px+1,py-1,1,1);
   }else if(Math.abs(r-b)<48){
    // Stone pores outside, fine brushed metal and paper inside.
    c.fillStyle='#27203222';c.fillRect(px,py,workshop?d:1,1);
    c.fillStyle='#fff9e927';c.fillRect(px,py-1,office?d:1,1);
   }
  }
  return t;
 }
 function paint(c,plate,scene,quality,w,h,x,y,vw,vh,scale){
  if(quality==='eco'||scale<1.15){
   if(input)reset();
   c.drawImage(plate,0,0,w,h);return;
  }
  if(scene==='campus'){
   if(input!==plate)source(plate,w,h,2,true);
   c.save();c.imageSmoothingEnabled=scale<base.width/w;
   c.drawImage(base,0,0,w,h);c.restore();
   return;
  }
  const d=quality==='ultra'?6:quality==='hd'?4:Math.min(3,Math.ceil(scale));
  if(plate!==input||density!==d)source(plate,w,h,d,false);
  const startX=Math.max(0,Math.floor(x/size)*size),startY=Math.max(0,Math.floor(y/size)*size);
  const endX=Math.min(w,x+vw+1),endY=Math.min(h,y+vh+1);
  // Do not evict a visible tile, even in the full-map camera mode.
  const limit=Math.max(Math.ceil((endX-startX)/size)*Math.ceil((endY-startY)/size),Math.floor(96*1024*1024/(4*((size+4)*d)**2)));
  c.save();c.imageSmoothingEnabled=true;
  for(let j=startY;j<endY;j+=size)for(let i=startX;i<endX;i+=size){
   const key=j*w+i;
   let t=tiles.get(key);
   if(t)tiles.delete(key);
   else t=tile(i,j,scene);
   tiles.set(key,t);
   const tw=Math.min(w-i,size),th=Math.min(h-j,size);
   c.drawImage(t,2*d,2*d,tw*d,th*d,i,j,tw,th);
  }
  while(tiles.size>limit){const k=tiles.keys().next().value;tiles.get(k).width=1;tiles.delete(k)}
  c.restore();
 }
 return {paint,reset};
})();
