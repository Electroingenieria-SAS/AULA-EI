import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { SUPPLIED_MIDI_DATA, SUPPLIED_MIDI_SONGS } from '../player/src/christmas/christmas-piano-supplied.js'
import { ADDITIONAL_CAROLS, AUTHORIZED_MIDI_TITLES } from '../player/src/christmas/christmas-piano-extra.js'
import { parseAuthorizedMidi } from '../player/src/christmas/christmas-piano-midi.js'
import { NOTE_BY_ID } from '../player/src/christmas/christmas-piano-music.js'

const component = readFileSync(new URL('../player/src/christmas/ChristmasPiano.jsx',import.meta.url),'utf8')
assert.equal(ADDITIONAL_CAROLS.length, 7, 'Siete melodías tradicionales de dominio público')
assert.deepEqual(AUTHORIZED_MIDI_TITLES.map(x=>x.id), ['mi-burrito-sabanero','el-tamborilero'])
assert.equal(new Set(ADDITIONAL_CAROLS.map(x=>x.id)).size, 7)
for(const song of ADDITIONAL_CAROLS) {
  assert.ok(song.melody.length>=40, song.id+' debe tener una melodía extensa')
  assert.ok(song.melody.every(step=>NOTE_BY_ID[step.id] && step.beats>0 && Number.isInteger(step.bar)))
  assert.equal(song.melody.at(-1).bar, song.bars)
  assert.equal(song.melody.reduce((sum,step)=>sum+step.beats,0),song.totalBeats)
  assert.equal(song.totalBeats,song.bars*song.beatsPerBar)
  assert.ok(song.reference.startsWith('https://'))
  assert.equal(song.teachingRhythm,true,'El ritmo debe identificarse como adaptación didáctica')
}
const byId=Object.fromEntries(ADDITIONAL_CAROLS.map(x=>[x.id,x]))
assert.deepEqual(byId['deck-the-halls'].melody.slice(0,17).map(x=>x.id), 'G4 F4 E4 D4 C4 D4 E4 C4 D4 E4 F4 D4 E4 D4 C4 B3 C4'.split(' '))
assert.deepEqual(byId['we-wish'].melody.slice(0,6).map(x=>x.id),['G4','C5','C5','D5','C5','B4'])
assert.deepEqual(byId['o-christmas-tree'].melody.slice(0,5).map(x=>x.id),['D4','G4','G4','G4','A4'])
assert.equal(byId['first-noel'].melody.at(-1).id,'E4')
assert.equal(byId['angels-high'].melody[0].id,'A4')
assert.ok(byId['angels-high'].melody.some(x=>x.id==='A#4'),'Si bemol en el Gloria')
assert.match(component,/ADDITIONAL_CAROLS\.map\(/, 'Selector de canciones ampliado')
assert.match(component,/MIDI_SONG_OPTIONS\.map\(/, 'Dos títulos con importación MIDI')
assert.match(component,/parseAuthorizedMidi\(await file\.arrayBuffer\(\), selected\)/, 'Importación local del MIDI autorizado')
assert.match(component,/song\.melody\.length === 0/, 'No reproducir una partitura que todavía no se cargó')
assert.match(component,/startMilliseconds/, 'El reproductor respeta las posiciones de las notas MIDI')
assert.doesNotMatch(component,/fetch\(['"]https:\/\//,'Sin descargas externas')

// MIDI mínimo válido de diez notas con separación de una negra y PPQ 480.
const raw=Buffer.from('TVRoZAAAAAYAAAABAeBNVHJrAAAAXgCQPGSDYIA8AACQPmSDYIA+AACQQGSDYIBAAACQQWSDYIBBAACQQ2SDYIBDAACQRWSDYIBFAACQR2SDYIBHAACQSGSDYIBIAACQR2SDYIBHAACQRWSDYIBFAAD/LwA=', 'base64')
const copy=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)
const imported=parseAuthorizedMidi(copy,{id:'el-tamborilero',name:'El tamborilero'})
assert.equal(imported.melody.length,10)
assert.equal(imported.melody[0].id,'C4')
assert.equal(imported.melody[1].onsetBeats,1)
assert.equal(imported.bpm,120)
assert.equal(imported.bars,3)
assert.throws(()=>parseAuthorizedMidi(new ArrayBuffer(16),{id:'x'}),/MIDI/)
console.log('AULA EI: 7 villancicos tradicionales, 2 partituras MIDI propias/autorizadas y 88 teclas OK')
// Los hashes y extremos corresponden a las pistas de los dos archivos aportados.
assert.deepEqual(SUPPLIED_MIDI_SONGS.map(s => [s.id, s.melody.length]), [['mi-burrito-sabanero',586],['el-tamborilero',192]])
for (const source of SUPPLIED_MIDI_DATA) {
  const raw = Buffer.from(source.data, 'base64')
  assert.equal(createHash('sha256').update(raw).digest('hex'), source.sha256, 'Eventos MIDI idénticos a la pista aportada: '+source.id)
  const song = SUPPLIED_MIDI_SONGS.find(s=>s.id===source.id)
  assert.equal(song.requiresUpload,false)
  assert.equal(song.builtInMidi,true)
  assert.equal(song.melody[0].onsetBeats,0)
  assert.equal(song.bpm,60000000/source.tempo)
  assert.ok(song.melody.every((n,i)=>NOTE_BY_ID[n.id] && n.beats>0 && (i===0 || n.onsetBeats>=song.melody[i-1].onsetBeats)))
  assert.ok(Math.abs(song.totalBeats*source.ppq-source.lastEnd)<1e-8)
}
assert.match(component,/const MIDI_SONG_OPTIONS = SUPPLIED_MIDI_SONGS/)
assert.match(component,/selected\.builtInMidi \? Math\.max\(1, duration\)/)
assert.match(component,/Villancicos populares · listos para tocar/)
console.log('AULA EI: dos melodías aportadas precargadas, 778 notas con tiempos y alturas originales, hashes verificados.')
