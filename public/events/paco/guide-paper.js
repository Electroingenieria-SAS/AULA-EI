(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PacoGuideArt=api;})(typeof globalThis==='object'?globalThis:this,function(){'use strict';
const ids=["objective","location","direction","door","exit","elevator","stairs","campus","library","workshop","offices","hub","talk","interact","inspect","clue","glint","collect","music","cat","apple","hammer","scan","reconcile","pack","seal","label","dispatch","document","camera","timer","verify","process","approval","reward","locked","done","ranking","warning","floor-ring"],images=Object.create(null);
const travel={biblioteca:'library',taller:'workshop',oficinas:'offices',centro:'hub',salida:'exit',office_elevator:'elevator',office_stairs:'stairs'};
const steps={camilo:'talk',diana:'talk',olga:'talk',recepcion:'scan',a01:'scan',a02:'scan',b02:'scan',plan:'reconcile','pick-a':'collect','pick-b':'collect',pack:'pack',seal:'seal',label:'label',load:'dispatch',send:'dispatch',reward:'reward',interview:'talk',record:'document',photo1:'camera',photo2:'camera',time1:'timer',time2:'timer',verify:'verify',design:'process',review:'approval',approve:'approval'};
function targetIcon(dest,step){if(!dest)return null;if(dest.kind==='travel')return travel[dest.id]||'door';if(dest.id.startsWith('hub_')&&['hub_library','hub_workshop','hub_office','hub_grand'].includes(dest.id))return 'reward';if(dest.npc)return 'talk';return steps[step?.id]||'objective'}
function actionIcon(z,flags={}){if(!z)return null;const id=z.id;if(z.npc?.item==='tree')return flags.hammer?'hammer':'inspect';if(z.npc?.item==='cat')return 'cat';if(z.npc?.item==='apple')return 'apple';if(z.npc)return z.npc.id==='caroler'?'music':'talk';if(travel[id])return travel[id];if(id==='hub_timer')return 'timer';if(id==='hub_ranking')return 'ranking';if(flags.reward)return {locked:'locked',available:'reward',claimed:'done'}[flags.reward]||'interact';if(id==='piano')return flags.piano?'music':'locked';if(flags.prop===0)return 'inspect';if(flags.prop===1)return 'collect';if(flags.prop===2)return 'done';return 'interact'}
function edgePoint(w,h,x,y){if(x>=44&&x<=w-44&&y>=70&&y<=h-70)return null;const cx=w/2,cy=h/2,dx=x-cx,dy=y-cy,mx=Math.min(65,w*.18),my=Math.min(100,h*.18),f=Math.min((cx-mx)/Math.max(.01,Math.abs(dx)),(cy-my)/Math.max(.01,Math.abs(dy)));return {x:cx+dx*f,y:cy+dy*f,angle:Math.atan2(dy,dx)}}
const layerIds=["door-leaf","elevator-left","elevator-right","speech-dot","scan-line","spark","note","attention-ray"];
const layers=Object.create(null);
const slow=new Set(['done','locked','warning','ranking']);
const floats=new Set(['objective','location','reward','glint','clue','collect','music','talk','interact']);
const directions=new Set(['direction']);
const TAU=Math.PI*2;
function motionAt(id,time=0,mode='idle',reduced=false){
 if(reduced||mode==='static'||slow.has(id))return {x:0,y:0,scale:1,angle:0,phase:0,open:0,alpha:1};
 const phase=((Math.max(0,time)%1800)/1800),u=TAU*phase;
 const active=mode==='objective'||mode==='action',amp=active?1:.52;
 const bounce=(1-Math.cos(u))*.5;
 const open=(1-Math.cos(u))*.5*(active?1:.34);
 return {x:0,y:floats.has(id)?-5.5*bounce*amp:0,scale:1+(id==='floor-ring'?.16:id==='glint'?.17:directions.has(id)?.07:.045)*bounce*amp,angle:id==='reward'?Math.sin(u)*.09*amp:id==='hammer'?Math.sin(u)*.10*amp:0,phase,open,alpha:id==='floor-ring'?.60+.40*bounce:1};
}
async function preload(loader){await Promise.all([...ids.map(async id=>{try{images[id]=await loader('assets/guide-paper/'+id+'.svg')}catch{}}),...layerIds.map(async id=>{try{layers[id]=await loader('assets/guide-paper/layers/'+id+'.svg')}catch{}})]);return ids.filter(id=>!images[id])}
function layer(ctx,id,w,h,dx=0,dy=0,sx=1,sy=sx,opacity=1,pivotX=0){const im=layers[id];if(!im)return false;ctx.save();try{ctx.globalAlpha*=opacity;ctx.translate(dx+pivotX,dy);ctx.scale(sx,sy);ctx.translate(-pivotX,0);ctx.drawImage(im,-w/2,-h/2,w,h);return true}finally{ctx.restore()}}
function paint(ctx,id,x,y,w,h=w,angle=0,alpha=1,options={}){
 const im=images[id];if(!im)return false;
 const mode=options.mode||'idle',reduced=options.reduced===true,now=Number.isFinite(options.now)?options.now:0;
 const m=motionAt(id,now,mode,reduced),active=mode==='objective'||mode==='action';
 ctx.save();try{ctx.translate(x,y+m.y*h/96);ctx.rotate(angle+m.angle);ctx.scale(m.scale,m.scale);ctx.globalAlpha*=alpha*m.alpha;ctx.imageSmoothingEnabled=true;
 ctx.drawImage(im,-w/2,-h/2,w,h);
 if(id==='door'){layer(ctx,'door-leaf',w,h,0,0,1-.73*m.open,1,1,-w*18/96)}
 if(id==='elevator'){layer(ctx,'elevator-left',w,h,-w*12/96*m.open,0,1-.48*m.open,1,1,-w*25/96);layer(ctx,'elevator-right',w,h,w*12/96*m.open,0,1-.48*m.open,1,1,w*25/96)}
 if(id==='talk'){for(let i=0;i<3;i++){const t=reduced?0:(1-Math.cos(TAU*(m.phase*2-i*.17)))*.5;layer(ctx,'speech-dot',w,h,(i-1)*w*17/96,-h*4/96-t*h*3/96,1+.22*t,1+.22*t,.75+.25*t)}}
 if(id==='scan'&&!reduced&&active){layer(ctx,'scan-line',w,h,0,(-.27+.54*m.open)*h,1,1,.65+.35*Math.sin(Math.PI*m.open))}
 if(!reduced&&active&&(id==='reward'||id==='collect'||id==='glint')){const a=.2+.8*Math.sin(Math.PI*m.phase)**2;layer(ctx,'spark',w*.28,h*.28,w*.37,-h*.36,.75+.25*m.open, .75+.25*m.open,a)}
 if(!reduced&&active&&id==='music'){const t=m.phase;layer(ctx,'note',w*.28,h*.28,w*.33,-h*(.27+.33*t),1,1,Math.sin(Math.PI*t))}
 if(!reduced&&active&&(id==='objective'||id==='interact'||id==='clue')){layer(ctx,'attention-ray',w*.63,h*.63,0,-h*.37,1,1,Math.sin(Math.PI*m.phase)**2)}
 return true;}finally{ctx.restore()}}
return {ids,layerIds,targetIcon,actionIcon,edgePoint,preload,paint,motionAt};});