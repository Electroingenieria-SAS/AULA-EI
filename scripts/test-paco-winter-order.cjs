const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const game=fs.readFileSync(path.join(__dirname,'../public/events/paco/game.js'),'utf8');
const seasonal=game.slice(game.indexOf('let lastCinematicSeason=null;'),game.indexOf('function talkStory('));
const update=game.slice(game.indexOf('function updatePianoPlayback(t)'),game.indexOf('Array.from(document.getElementById(\'pianoKeys\').children).forEach'));
assert(seasonal.includes('firstCarolCompleted'));assert(update.includes('firstCarolCompleted()'));
function scenario({qa=false,audit=false,override='auto'}={}){
 const calls=[];let endFilm;
 const c={ready:true,launchActive:false,scene:'library',debug:false,transition:false,dlg:{open:true,close(){this.open=false}},pauseDialog:{open:false},levelLab:false,PACO_TEST_MODE:qa,pacoQA:qa,pacoFinalPreview:false,location:{search:audit?'?cinemaAudit=1':''},URLSearchParams,campusSeason:{value:override},campusSky:{value:'auto'},scenes:{campus:{}},campusMap:{},pacoDepthRegions(){return []},CampusWeather:{frame(...a){assert.equal(a[6],true);calls.push('snow prepared')}},run:{library:{song:0,notes:[1],music:false}},pianoPlayback:{song:0,ac:null,started:0,shown:0,timeline:{events:[{offset:0}],duration:8}},christmasLit(){return c.run.library.song>=1},resetPianoUI(){c.pianoPlayback=null},saveGame(){calls.push('save')},mainFeature(title,body,name,end,opts){calls.push({name,scene:c.scene,dissolve:opts.dissolve,song:c.run.library.song});endFilm=end},logDialog(title){calls.push(title)},resumeAfterFilm(){calls.push('resume')},libraryNotebook(){},checkLibrary(){calls.push('completed')},updatePianoSheet(){},carols:[{notes:[0]}],performance:{now:()=>0}};
 vm.createContext(c);vm.runInContext(seasonal+update+";lastCinematicSeason='normal';",c);
 vm.runInContext('updatePianoPlayback(7900)',c);assert.equal(calls.length,0,'no winter before music finishes');
 vm.runInContext('updatePianoPlayback(8100)',c);assert.equal(c.run.library.song,1);
 const films=()=>calls.filter(x=>typeof x==='object');
 const expected=override!=='normal'&&(!qa||audit);
 assert.equal(films().length,expected?1:0);
 if(expected){assert.deepEqual({...films()[0]},{name:'season-winter',scene:'library',dissolve:true,song:1});assert(!calls.includes('¡Noche de paz completada!'),'guide waits until movie ends');endFilm();assert(calls.includes('¡Noche de paz completada!'))}
 else assert(calls.includes('¡Noche de paz completada!'));
 c.scene='campus';c.dlg.open=false;vm.runInContext('maybeSeasonFilm();maybeSeasonFilm()',c);
 assert.equal(films().length,expected?1:0,'never replay at campus exit');
 assert.equal(vm.runInContext('effectiveSeason()',c),override==='normal'?'normal':'winter');assert.equal(calls.includes('snow prepared'),override!=='normal');
}
scenario();scenario({qa:true,audit:true});scenario({qa:true});scenario({override:'normal'});
console.log('PASS: winter film starts after completed score in library, precedes next quest guidance, and does not replay on snowy campus entry.');
