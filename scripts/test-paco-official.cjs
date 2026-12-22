const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const game=fs.readFileSync(path.join(__dirname,'../public/events/paco/game.js'),'utf8')
const start=game.slice(0,game.indexOf('const canvas='))
const id='83d6ddc6-efe9-4581-86fa-24f8bd7603ba'
function context({host='aula-ei.vercel.app',query='',hash='',parent,grant=false,official=false}={}){
 const w={};w.parent=parent===false?w:{__pacoOfficialInit:()=>official?{snapshot:null}:null,__pacoReviewGrant:()=>grant}
 const c=vm.createContext({location:{hostname:host,search:query,hash},window:w,matchMedia:()=>({matches:false}),URLSearchParams})
 vm.runInContext(start,c)
 return vm.runInContext('({pacoQA,reviewerView,levelLab,PACO_TEST_MODE,pacoFinalPreview,officialPaco,pacoProfileScope,pacoStoragePrefix})',c)
}
let x=context({query:'?qa=1&view=test',hash:'#profile='+id+'&review=spoof&final=1',parent:false})
assert.equal(x.pacoQA,false);assert.equal(x.levelLab,false);assert.equal(x.pacoFinalPreview,false);assert.equal(x.pacoProfileScope,null)
x=context({query:'?view=test',hash:'#profile='+id+'&review=spoof&final=1'});assert.equal(x.reviewerView,false);assert.equal(x.pacoFinalPreview,false)
x=context({query:'?view=normal',hash:'#profile='+id,official:true});assert.equal(x.officialPaco,true);assert.match(x.pacoStoragePrefix,/v10:/)
x=context({query:'?view=test',hash:'#profile='+id+'&review=valid',grant:true});assert.equal(x.PACO_TEST_MODE,true);assert.equal(x.officialPaco,false)
x=context({query:'?view=final',hash:'#profile='+id+'&review=valid&final=1',grant:true});assert.equal(x.pacoFinalPreview,true);assert.match(x.pacoStoragePrefix,/final-preview:/)
x=context({host:'127.0.0.1',query:'?qa=1'});assert.equal(x.pacoQA,true);assert.equal(x.PACO_TEST_MODE,true)
const save=game.slice(game.indexOf('function saveGame(){'),game.indexOf('function restoreNearbyPosition'))
function saveTest(official,test,practice){
 const messages=[],stores=[]
 const c=vm.createContext({launchActive:false,PACO_TEST_MODE:test,ready:true,transition:null,run:{practice},log:{found:new Set()},office:{visited:new Set(),found:new Set(),extras:new Set()},scene:'campus',player:{x:1,y:2,dir:'up'},zoom:1,soundOn:true,graphicsQuality:'hd',campusMotion:{value:'on'},PacoClick:{mode:'hybrid'},lastSnapshot:'',lastSave:0,storageOK:true,officialPaco:official,window:{parent:{postMessage:m=>messages.push(m)}},location:{origin:'https://aula-ei.vercel.app'},localStorage:{setItem:(...x)=>stores.push(x)},SAVE_KEY:'save',performance:{now:()=>5}})
 vm.runInContext(save+';saveGame()',c);return {messages,stores}
}
assert.equal(saveTest(true,false,false).messages.length,1)
assert.equal(saveTest(true,false,true).messages.length,0)
assert.equal(saveTest(false,true,true).stores.length,0)
assert.equal(saveTest(false,false,true).messages.length,0)
console.log('PASS official cloud bridge, production URL bypass rejection, private review isolation, loopback-only QA, and new campaign namespace.')
