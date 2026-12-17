// Physical anchors stay outside portal solids. Move only the staged sprite while
// crossing the threshold. The destination is committed once under full cover.
function travelFloor(n,via='office_elevator'){
 const current=Number(scene.slice(-1)),dest='office'+n,lift=via==='office_elevator';
 if(transition||!scene.startsWith('office')||!officeMaps[dest]||current===n||
    (!lift&&(via!=='office_stairs'||Math.abs(n-current)!==1)))return;
 const station=officeMaps[dest].interactions.find(z=>z.id===via);
 if(dlg.open)dlg.close();
 releaseMovement();
 transition={officeRide:true,vertical:true,lift,dest,up:n>current,current,n,
  arrival:[Math.round(station.x+station.w/2),Math.round(station.y+station.h/2)],
  elapsed:0,switched:false,push:0,shade:0,open:0,walk:0,phase:player.phase};
 message.textContent='';
}
function officeRideTick(tr){
 const ramp=(v,a,b)=>smooth(Math.max(0,Math.min(1,(v-a)/(b-a))));
 const duration=reducedMotion ? .42 : tr.lift ? 2.62 : 2.15;
 const u=Math.min(1,tr.elapsed/duration);
 const cut=(tr.lift||reducedMotion) ? .5 : tr.up ? .68 : .32;
 if(!tr.switched&&u>=cut){
  changeScene(tr.dest);
  const [x,y]=tr.arrival;
  if(isBlocked(x,y))setPlayer(map.spawn.x,map.spawn.y,'down');
  else setPlayer(x,y,'down');
  tr.switched=true;
  if(tr.lift&&!reducedMotion)PacoSound.foley('elevator');
 }
 tr.progress=u;
 const q=tr.switched?(1-u)/(1-cut):u/cut;
 const [l,t,r,b]=tr.lift?map.lift:map.flight;
 tr.cx=(l+r)/2;tr.cy=(t+b)/2+24;
 tr.push=reducedMotion?0:ramp(q,0,.96)*(tr.lift?1.22:1);
 tr.shade=ramp(q,reducedMotion ? .08:tr.lift ? .81:.7,reducedMotion ? .8:.95);
 tr.open=ramp(q,.04,.31)*(1-ramp(q,.61,.81));
 tr.walk=tr.lift?ramp(q,.18,.6):ramp(q,0,.98);
 const fullFlight=!tr.lift&&tr.up!==tr.switched;
 const distance=fullFlight?b-t:tr.lift?59:40;
 const stride=tr.walk*distance/(tr.lift?13:19);
 tr.step=fullFlight?Math.abs(Math.sin(stride*Math.PI)):0;
 tr.feet=b-(tr.lift?10:fullFlight?b-t-31:23);
 tr.scale=1-tr.walk*(tr.lift ? .12:fullFlight ? .31:.08);
 player.dir=tr.switched||tr.lift&&q>.58?'down':'up';
 player.moving=!reducedMotion&&tr.walk>0&&tr.walk<1;
 player.phase=(tr.phase+stride*2.5*(tr.switched?-1:1)+100)%10;
 if(u===1){
  transition=null;releaseMovement();setPlayer(player.x,player.y,'down');
  message.textContent=map.name;saveGame();canvas.focus();
 }
}
function poseOfficeRide(tr){
 const x=player.x+(tr.cx-player.x)*tr.walk;
 const y=player.y+(tr.feet-player.y)*tr.walk-3.5*tr.step;
 ctx.translate(Math.round(x),Math.round(y));
 ctx.scale(tr.scale,tr.scale);ctx.translate(-player.x,-player.y);
}
// Open the original metal panels over a recessed, backlit cabin. Draw panels
// again above the passenger only when the feet have cleared the sill.
function drawLift(tr,front){
 if(front&&tr.walk<.99)return;
 const [l,t,r,b]=map.lift,w=r-l,h=b-t;
 ctx.save();
 if(!front){
  // Three amber pilot lights in the lintel track the car, including express trips.
  const progress=Math.min(1,Math.max(0,((tr.progress||0)-.34)/.32));
  const stop=Math.round(tr.current+(tr.n-tr.current)*progress);
  const mid=Math.round(l+w/2);
  ctx.fillStyle='#392b21';ctx.fillRect(mid-22,t-14,44,9);
  for(let i=1;i<=3;i++){
   ctx.fillStyle=stop===i?'#fff8bd':'#9e632d';
   ctx.fillRect(mid+(i-2)*13-4,t-12,8,5);
  }
 }
 ctx.beginPath();ctx.rect(l,t,w,h);ctx.clip();
 if(!front){
  const steel=ctx.createLinearGradient(l,0,r,0);
  for(const [p,color] of [[0,'#101827'],[.13,'#34435a'],[.16,'#946a37'],[.19,'#283549'],[.53,'#516783'],[.81,'#283549'],[.84,'#946a37'],[.87,'#34435a'],[1,'#101827']])steel.addColorStop(p,color);
  ctx.fillStyle=steel;ctx.fillRect(l,t,w,h);
  ctx.fillStyle='#171d30';ctx.fillRect(l,b-18,w,18);
  ctx.fillStyle='#122331';ctx.fillRect(r-14,t+34,10,28);
  for(let i=0;i<3;i++){
   ctx.fillStyle=tr.n===3-i?'#ffe398':'#8097ac';
   ctx.fillRect(r-11,t+38+7*i,4,4);
  }
  ctx.fillStyle='#c59043';ctx.fillRect(l,t+Math.round(.61*h),w,3);
  ctx.shadowColor='#ffd279';ctx.shadowBlur=10;ctx.fillStyle='#fff6c0';
  ctx.fillRect(l+11,t+5,w-22,4);ctx.fillRect(l+5,b-3,w-10,2);
  ctx.shadowBlur=0;
 }
 const half=w/2,shift=Math.round(half*tr.open);
 const sx=background.width/W,sy=background.height/H;
 for(const side of [-1,1]){
  const x=side<0?l:l+half;
  ctx.drawImage(background,x*sx,t*sy,half*sx,h*sy,x+side*shift,t,half,h);
 }
 ctx.restore();
}
