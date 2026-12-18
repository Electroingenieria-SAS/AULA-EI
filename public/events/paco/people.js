// The atlas has two actors per row, four complete drawings per actor.
const CampusPeople=(()=>{
 const order=['guide','librarian','supervisor','warehouse','coordinator','receptionist',
  'analyst','executive','olga','caroler','archive','audit','process','team1','team2','team3','team4'];
 const actors=new Map(),waves=new Map(),portraits=new Map(),stepSheets=new Map();
 const sidestepIds=new Set(['team1','team2','team3','team4']);
 const STEP_FRAMES=12;
 const poses=[0,1,2,3,2,3,2,1,0];
 let atlas;
 async function prepare(load,assets){
  atlas=await load('assets/people-v54.webp');
  if(atlas.width!==1536||atlas.height!==2304)throw Error('Atlas de personajes incompleto');
  const portrait=document.createElement('canvas');portrait.width=192;portrait.height=256;
  const g=portrait.getContext('2d');
  order.forEach((id,i)=>{
   const x=(i%2)*768,y=Math.floor(i/2)*256;
   actors.set(id,{x,y,pace:106+i%4*8,offset:i*.917,base:0});
   g.clearRect(0,0,192,256);g.drawImage(atlas,x,y,192,256,0,0,192,256);
   assets[id]=portrait.toDataURL('image/png');portraits.set(id+':0',assets[id]);
  });
  for(const [id,source] of [['resident-coach','team1'],['resident-pond','team4']]){
   actors.set(id,{...actors.get(source),offset:actors.get(source).offset+.415});
   assets[id]=assets[source];portraits.set(id+':0',assets[id]);
  }
 }
 function pose(id,distance,time,enabled){
  if(!enabled||distance>158){waves.delete(id);return 0}
  if(distance<119&&!waves.has(id))waves.set(id,time);
  if(!waves.has(id))return 0;
  return poses[Math.floor((time-waves.get(id))/actors.get(id).pace)]||0;
 }
 // Gesture cadence varies by role. Only use the approved atlas's existing
 // hand poses for greeting and emphasis; never pretend they are walk cycles.
 const speech=[0,0,1,1,2,1,0,0,1,2,3,2,1,0,0,0];
 function speakingFrame(id,elapsed,enabled=true){
  if(!enabled||!actors.has(id))return 0;
  return speech[Math.floor(Math.max(0,elapsed)/(actors.get(id).pace*1.65))%speech.length];
 }
 function activity(id,distance,time,enabled,dialogue=null){
  if(!enabled){pose(id,distance,time,false);return {frame:0,breath:0,lean:0,state:'still'};}
  const actor=actors.get(id);
  if(!actor)return {frame:0,breath:0,lean:0,state:'still'};
  const t=time/1000,breath=Math.sin(t*(1.8+(actor.pace-106)*.012)+actor.offset)*.009;
  if(dialogue?.active){
   return {frame:speakingFrame(id,dialogue.elapsed),breath,lean:0,state:'speaking'};
  }
  const frame=pose(id,distance,time,true);
  const attention=distance<158?1-Math.min(1,Math.max(0,(distance-45)/113)):0;
  const lean=Math.sin(t*.85+actor.offset)*(.006+.008*attention);
  return {frame,breath,lean,state:frame?'greeting':attention>.45?'attentive':'idle'};
 }
 function portrait(id,frame=0){
  if(!actors.has(id))return null;
  const key=id+':'+frame;if(portraits.has(key))return portraits.get(key);
  const {x,y}=actors.get(id),tile=document.createElement('canvas');
  tile.width=192;tile.height=256;
  tile.getContext('2d').drawImage(atlas,x+192*frame,y,192,256,0,0,192,256);
  const url=tile.toDataURL('image/png');portraits.set(key,url);return url;
 }
 // Dedicated short lateral-step cycle. Only the bottom of the approved
 // trouser/boot silhouette is articulated; head, hands, logos and torso
 // are copied without edits. No greeting frame is used as a walking pose.
 function stepSheet(id){
  if(!sidestepIds.has(id))return null;
  if(stepSheets.has(id))return stepSheets.get(id);
  const {x,y}=actors.get(id),sheet=document.createElement('canvas');
  sheet.width=192*STEP_FRAMES;sheet.height=256*2;
  const c=sheet.getContext('2d');
  c.imageSmoothingEnabled=false;
  // The four celebration staff have trousers and closed shoes. Split
  // below the lowest hand, across the existing gap between the boots.
  const split=207;
  for(let row=0;row<2;row++)for(let frame=0;frame<STEP_FRAMES;frame++){
   const direction=row===0?1:-1,phase=frame/STEP_FRAMES;
   c.save();c.translate(frame*192,row*256);
   c.drawImage(atlas,x,y,192,split,0,0,192,split);
   for(const foot of [0,1]){
    const t=(phase+foot*.5)%1,stance=t<.5;
    const f=stance?t*2:(t-.5)*2;
    // The supporting foot travels opposite the body; the other lifts and
    // recovers. The upper edge is fixed at the split to avoid open seams.
    const offset=direction*(stance?7-14*f:-7+14*f);
    const lift=stance?0:5*Math.sin(Math.PI*f);
    c.save();c.translate(foot*96,split);
    c.transform(1,0,offset/(256-split),1-lift/(256-split),0,0);
    c.drawImage(atlas,x+foot*96,y+split,96,256-split,0,0,96,256-split);c.restore();
   }
   c.restore();
  }
  stepSheets.set(id,sheet);return sheet;
 }
 function stepFrame(distance,h){
  // World distance, not elapsed time, controls the cycle. The same gait
  // speed is retained when the frame rate changes.
  const stride=28*h/244;
  return Math.floor((Math.max(0,distance)/stride%1)*STEP_FRAMES)%STEP_FRAMES;
 }
 function draw(c,n,frame,h,visual=null){
  const {x,y}=actors.get(n.id);
  const scale=h/244;
  c.save();c.translate(n.x,n.y);
  const breath=visual?.breath||0,lean=visual?.lean||0;
  c.transform(1,0,-lean,1,0,0);c.scale(1-breath*.4,1+breath);
  c.imageSmoothingEnabled=Math.hypot(c.getTransform().a,c.getTransform().b)*scale<1;c.imageSmoothingQuality='high';
  const steps=visual?.step?.moving?stepSheet(n.id):null;
  if(steps){
   c.drawImage(steps,192*stepFrame(visual.step.distance,h),visual.step.direction<0?256:0,192,256,-96*scale,-250*scale,192*scale,256*scale);
  }else c.drawImage(atlas,x+192*frame,y,192,256,-96*scale,-250*scale,192*scale,256*scale);
  c.restore();
 }
 return {prepare,pose,activity,portrait,speakingFrame,draw,stepSheet,stepFrame,canStep:id=>sidestepIds.has(id),reset:()=>waves.clear(),has:id=>actors.has(id)};
})();
