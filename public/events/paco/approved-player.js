/* Keep V49 save indices stable. V50 adds three four-direction walking sets. */
const PacoApprovedPlayer=(()=>{
 const names=Object.freeze(['Sin accesorios','Bigote clásico','Bigote herradura','Bigote rizado','Gafas rectangulares','Gafas redondas','Visor azul','Gafas y bigote · ojos verdes','Gafas y bigote · ojos azules','Visor y bigote rizado',...PacoWomenWalk.names]);
 const clean=v=>Number.isInteger(v)&&v>=0&&v<names.length?v:0;
 const images=new Map(),frames=PacoMotion.frames;
 const height=mapHeight=>Math.max(72,Number(mapHeight)||82);
 let maxVisible=0;
 const key=(v,d)=>clean(v)>=10?'woman-'+v+'-'+(d==='left'?'right':d):d==='up'?'up':String(clean(v)+1).padStart(2,'0')+'-'+d;
 async function prepare(){
  const motion=PacoMotion.prepare();
  const keys=['up',...names.slice(0,10).flatMap((_,i)=>['down','right','left'].map(d=>key(i,d)))];
  await Promise.all([motion,Promise.all(keys.map(async k=>{
   const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('No se pudo cargar PACO '+k));i.src='./assets/player-v49/'+k+'.webp'});
   register(k,im,true);
  }))]);
  await Promise.all(PacoWomenWalk.names.map(async (_,i)=>{
   const down=await PacoWomenWalk.front(i);
   const base=images.get(i===0?'05-right':'01-right').im;
   const {right,up}=PacoWomenWalk.directions(i,base,images.get('up').im);
   for(const [d,im] of Object.entries({down,right,up}))register(key(i+10,d),im,false);
  }));
 }
 function register(k,im,original){
   if(im.width!==1088||im.height!==362)throw Error('Atlas PACO inválido: '+k);
   const c=document.createElement('canvas');c.width=im.width;c.height=im.height;
   const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
   const alpha=g.getImageData(0,0,im.width,im.height).data,bounds=[];
   for(let f=0;f<4;f++){
    let top=362,bottom=-1;
    for(let y=0;y<362;y++)for(let x=0;x<272;x++)if(alpha[(y*1088+f*272+x)*4+3]>=96){top=Math.min(top,y);bottom=Math.max(bottom,y)}
    if(bottom<top)throw Error('Fotograma PACO vacío: '+k);
    bounds.push({top,bottom});if(original)maxVisible=Math.max(maxVisible,bottom-top+1);
   }
   images.set(k,{im,bounds});
 }
 function draw(c,v,d,action,phase,time,low=0,beat=0,h=82,visual=null){
  const item=images.get(key(v,d));if(!item)return false;
  if(action==='walk'||action==='run'||(action==='dance'&&beat>0)){
   const facing=action==='dance'?'down':d==='left'?'right':d;
   c.save();
   // The foot baseline is the transform origin. Preserve the authored gait
   // and its support foot; lean the upper silhouette without shifting world position.
   const crouch=Math.max(0,Math.min(1,low));
   if(action!=='dance'){
    const lean=visual?.lean||0,sign=d==='right'?1:d==='left'?-1:0;
    c.transform(1,0,-sign*lean*.085,1,0,0);
    c.scale(1+crouch*.035,1-crouch*.18);
   }
   const drawn=PacoMotion.draw(c,images.get(key(v,facing)).im,clean(v),d,action,phase,time,h);
   c.restore();return drawn;
  }
  const frame=0;
  const b=item.bounds[frame],scale=h/maxVisible,w=272*scale,dh=362*scale;
  c.save();c.imageSmoothingEnabled=false;
  const crouch=Math.max(0,Math.min(1,low)),dance=Math.max(0,Math.min(1,beat));
  const breath=visual?.idle?Math.sin(visual.time*2.15)*.008:0;
  c.translate(dance*Math.sin(time*8)*h*.035,0);
  c.scale(1+crouch*.06-breath*.45,1-crouch*.18+breath);
  if(clean(v)>=10&&d==='left')c.scale(-1,1);
  c.drawImage(item.im,frame*272,0,272,362,Math.round(-w/2),Math.round(-(b.bottom+1)*scale),Math.round(w),Math.round(dh));
  c.restore();return true;
 }
 return Object.freeze({names,clean,prepare,draw,height,get loaded(){return images.size},frames});
})();
