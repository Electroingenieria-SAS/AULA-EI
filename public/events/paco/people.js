// The atlas has two actors per row, four complete drawings per actor.
const CampusPeople=(()=>{
 const order=['guide','librarian','supervisor','warehouse','coordinator','receptionist',
  'analyst','executive','olga','caroler','archive','audit','process','team1','team2','team3','team4'];
 const actors=new Map(),waves=new Map(),portraits=new Map();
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
 function draw(c,n,frame,h,visual=null){
  const {x,y}=actors.get(n.id);
  const scale=h/244;
  c.save();c.translate(n.x,n.y);
  const breath=visual?.breath||0,lean=visual?.lean||0;
  c.transform(1,0,-lean,1,0,0);c.scale(1-breath*.4,1+breath);
  c.imageSmoothingEnabled=Math.hypot(c.getTransform().a,c.getTransform().b)*scale<1;c.imageSmoothingQuality='high';
  c.drawImage(atlas,x+192*frame,y,192,256,-96*scale,-250*scale,192*scale,256*scale);
  c.restore();
 }
 return {prepare,pose,activity,portrait,speakingFrame,draw,reset:()=>waves.clear(),has:id=>actors.has(id)};
})();
