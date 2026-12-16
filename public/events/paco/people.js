// The atlas has two actors per row, four complete drawings per actor.
const CampusPeople=(()=>{
 const order=['guide','librarian','supervisor','warehouse','coordinator','receptionist',
  'analyst','executive','olga','caroler','archive','audit','process','team1','team2','team3','team4'];
 const actors=new Map(),waves=new Map();
 const poses=[0,1,2,3,2,3,2,1,0];
 let atlas;
 async function prepare(load,assets){
  atlas=await load('assets/people-v54.webp');
  if(atlas.width!==1536||atlas.height!==2304)throw Error('Atlas de personajes incompleto');
  const portrait=document.createElement('canvas');portrait.width=192;portrait.height=256;
  const g=portrait.getContext('2d');
  order.forEach((id,i)=>{
   const x=(i%2)*768,y=Math.floor(i/2)*256;
   actors.set(id,{x,y,pace:106+i%4*8});
   g.clearRect(0,0,192,256);g.drawImage(atlas,x,y,192,256,0,0,192,256);
   assets[id]=portrait.toDataURL('image/png');
  });
 }
 function pose(id,distance,time,enabled){
  if(!enabled||distance>158){waves.delete(id);return 0}
  if(distance<119&&!waves.has(id))waves.set(id,time);
  if(!waves.has(id))return 0;
  return poses[Math.floor((time-waves.get(id))/actors.get(id).pace)]||0;
 }
 function draw(c,n,frame,h){
  const {x,y}=actors.get(n.id);
  const scale=h/244;
  c.imageSmoothingEnabled=c.getTransform().a*scale<1;c.imageSmoothingQuality='high';
  c.drawImage(atlas,x+192*frame,y,192,256,n.x-96*scale,n.y-250*scale,192*scale,256*scale);
 }
 return {prepare,pose,draw,reset:()=>waves.clear(),has:id=>actors.has(id)};
})();
