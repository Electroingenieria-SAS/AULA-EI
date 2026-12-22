const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../public/events/paco/cinema.js'),'utf8');
function scenario({drawFails=false,decoderFails=false,missingEnded=false,rafFails=false}={}){
 let now=0,next=1,finished=0,video,drawBroken=drawFails;
 const timers=new Map(),intervals=new Map(),raf=new Map(),overlays=[];
 let cleared=0;const ctx={clearRect(){cleared++},drawImage(){if(drawBroken)throw Error('GPU frame unavailable')},getImageData(){return {data:new Uint8ClampedArray(256).fill(120)}}};
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.classList={add(){},remove(){},toggle(){}};this.handlers={};this.isConnected=true;this.paused=false;this.readyState=4;this.currentTime=0;this.duration=15;this.videoWidth=1920;this.videoHeight=1080;this.ended=false}
  append(...x){this.children.push(...x)} before(n){} setAttribute(k,v){this[k]=v} removeAttribute(){} getContext(){return ctx} remove(){this.isConnected=false;this.removed=true} addEventListener(n,f){this.handlers[n]=f} emit(n){this.handlers[n]?.()} play(){this.paused=false;return Promise.resolve()} pause(){if(decoderFails)throw Error('Decoder reset');this.paused=true}load(){if(decoderFails)throw Error('Decoder reset')}canPlayType(){return 'probably'}
 }
 const body=new E('body');body.append=(o)=>overlays.push(o);
 const options=new E('options');options.children=[new E('button'),new E('button')];const elements={logOptions:options,missionBody:new E('p')};
 const doc=new E('document');doc.body=body;doc.hidden=false;doc.createElement=t=>{const e=new E(t);if(t==='video')video=e;return e};doc.getElementById=k=>elements[k]||new E('div');
 const dlg={open:true,classList:{add(){},remove(){}},querySelectorAll:()=>[]};
 const sc={document:doc,dlg,reducedMotion:false,window:{innerWidth:1920,innerHeight:1080,devicePixelRatio:1},navigator:{userActivation:{hasBeenActive:true}},soundOn:true,AbortController,performance:{now:()=>now},setTimeout:f=>{const i=next++;timers.set(i,f);return i},clearTimeout:i=>timers.delete(i),setInterval:f=>{const i=next++;intervals.set(i,f);return i},clearInterval:i=>intervals.delete(i),requestAnimationFrame:f=>{if(rafFails)throw Error('Animation unavailable');const i=next++;raf.set(i,f);return i},cancelAnimationFrame:i=>raf.delete(i),logDialog(){dlg.open=true},console};
 vm.createContext(sc);vm.runInContext(source+';this.director=PacoCinema',sc);
 const d=sc.director;
 d.movie('Opening',[['campus','Inicio']],'opening-anime',()=>{finished++;dlg.open=false},()=>{throw Error('Unexpected fallback')},{feature:true,autoFinish:true,dissolve:true});
 assert.equal(d.movieActive(),true);
 video.currentTime=14.8;now=500;video.emit('timeupdate');
 video.currentTime=15;now=1500;
 if(missingEnded){for(const f of [...intervals.values()])f()}else{video.ended=true;video.emit('ended')}
 assert.equal(finished,1,'end callback runs even if canvas/decoder fails');
 assert.equal(d.movieActive(),false,'no blocking movie');assert.equal(dlg.open,false);assert.equal(intervals.size,0);
 video.emit('ended');assert.equal(finished,1,'idempotent');
 if(!drawFails&&!rafFails){assert.equal(overlays.length,1);assert.equal(overlays[0].style.pointerEvents,'none');for(const f of [...raf.values()])f(now+650);assert.ok(cleared>0,'pixel tiles reveal live world');}
 for(const f of [...timers.values()])f();assert.ok(overlays.every(o=>o.removed),'overlay removed by hard deadline');
}
scenario();scenario({drawFails:true});scenario({decoderFails:true});scenario({missingEnded:true});scenario({rafFails:true});
console.log('PASS: normal ending, unavailable image, decoder teardown exception, absent ended event and interrupted animation all restore gameplay.');
