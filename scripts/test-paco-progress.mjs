import assert from 'node:assert/strict'
import { readPacoProgress as readProgress } from '../player/src/events/paco-progress.js'

const readPacoProgress = (id, storage) => readProgress(id, storage, false)
const id = '11111111-1111-4111-8111-111111111111'
const other = '22222222-2222-4222-8222-222222222222'
const key = 'aula-ei:event:paco:v10:' + id + ':'
const data = new Map()
const storage = { getItem: k => data.get(k) ?? null }
const put = (run, ranking = []) => {
  data.set(key + 'save', JSON.stringify({v:1,run}))
  data.set(key + 'ranking', JSON.stringify(ranking))
}
const mission = (end = null, claimed = false) => ({start:1,end,claimed})
const run = {id:'run-1',started:1,practice:false,missions:{library:mission(10,true),workshop:mission(20),office:mission()},grandClaimed:false}
assert.deepEqual(readPacoProgress(id,storage), {available:true,started:false,practice:false,completed:0,claimed:0,rank:null})
put(run)
assert.deepEqual(readProgress(id,storage,true), {available:true,started:false,practice:true,completed:0,claimed:0,rank:null})
assert.deepEqual(readProgress(id,storage), readPacoProgress(id,storage))
assert.deepEqual(readPacoProgress(id,storage), {available:true,started:true,practice:false,completed:2,claimed:1,rank:null})
assert.equal(readPacoProgress(other,storage).completed,0)
assert.equal(readPacoProgress('',storage).available,false)
run.missions.office = mission(30,true)
run.missions.workshop.claimed = true
run.grandClaimed = true
put(run,[{id:'run-1',name:'PACO',date:'2026-12-07',ms:30},{id:'run-2',name:'PACO',date:'2026-12-06',ms:20}])
assert.equal(readPacoProgress(id,storage).rank,2)
assert.equal(readPacoProgress(id,storage).claimed,4)
run.practice = true
put(run,[{id:'run-1',name:'PACO',date:'2026-12-07',ms:30}])
assert.equal(readPacoProgress(id,storage).rank,null)
assert.equal(readPacoProgress(id,storage).practice,true)
data.set(key+'ranking','broken')
assert.equal(readPacoProgress(id,storage).completed,3)
data.set(key+'save','broken')
assert.equal(readPacoProgress(id,storage).available,false)
assert.equal(readPacoProgress(id,{getItem(){throw new Error('blocked')}}).available,false)
console.log('PACO: 12 assertions passed')

// Final preview state is stored under a different key and never represented as a completed real run.
data.set(key+'final-preview:save',JSON.stringify({v:1,run:{...run,grandClaimed:true}}))
data.delete(key+'save')
assert.equal(readProgress(id,storage).completed,0)

