/* V76: pure spatial acoustics and mixer policies. No DOM or audio dependency. */
const PacoAcoustics=(()=>{
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
 const profiles=Object.freeze({
  campus:{room:0,decay:.12,wet:.015},
  library:{room:.015,decay:.58,wet:.17},library2:{room:.012,decay:.50,wet:.15},
  workshop:{room:.012,decay:.78,wet:.19},warehouse:{room:.009,decay:.95,wet:.23},
  office1:{room:.006,decay:.29,wet:.08},office2:{room:.006,decay:.31,wet:.09},office3:{room:.006,decay:.34,wet:.10},
  hub:{room:.009,decay:.72,wet:.21}
 });
 function closestOnShore(x,y,shore){
  let best={x,y,distance:Infinity};
  for(let i=0;i<shore.length;i++){
   const [a,b]=shore[i],[u,v]=shore[(i+1)%shore.length],dx=u-a,dy=v-b;
   const k=clamp(((x-a)*dx+(y-b)*dy)/Math.max(1,dx*dx+dy*dy));
   const px=a+k*dx,py=b+k*dy,d=Math.hypot(px-x,py-y);
   if(d<best.distance)best={x:px,y:py,distance:d};
  }
  return best;
 }
 function source(listener,x,y,radius=240,near=20){
  const dx=x-listener.x,dy=y-listener.y,distance=Math.hypot(dx,dy);
  const linear=clamp((radius-distance)/Math.max(1,radius-near));
  // Smooth near-field and fade to silence outside the audible radius.
  return {distance,gain:linear*linear*(3-2*linear),pan:clamp(dx/Math.max(85,distance),-.85,.85)};
 }
 function settings(value){
  const defaults={music:.85,ambient:.85,effects:1,voice:1,spatial:true};
  const clean={...defaults};
  for(const k of ['music','ambient','effects','voice'])if(Number.isFinite(value?.[k]))clean[k]=clamp(value[k]);
  if(typeof value?.spatial==='boolean')clean.spatial=value.spatial;
  return clean;
 }
 function levels({piano=false,speaking=false,voice=false,dialog=false,priority=0}={}){
  return {music:piano?0:speaking||voice?.27:priority>=6?.18:dialog?.46:priority>=5?.58:1,
          ambient:piano?0:speaking||voice?.28:priority>=6?.20:dialog?.50:priority>=5?.58:1};
 }
 return Object.freeze({closestOnShore,source,profiles,settings,levels});
})();
