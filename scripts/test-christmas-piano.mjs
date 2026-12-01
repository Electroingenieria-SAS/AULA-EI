import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  CHRISTMAS_PIANO_SONGS, CONCERT_A4_HZ, NOTE_BY_ID, NOTE_BY_MIDI,
  NOTE_BY_SHORTCUT, PIANO_NOTES, PIANO_MIN_MIDI, PIANO_MAX_MIDI,
  PIANO_WHITE_KEY_WIDTH, midiToFrequency, shortcutForNote, shortcutMapForOctave,
} from '../player/src/christmas/christmas-piano-music.js'
import { createPianoSound } from '../player/src/christmas/christmas-piano-sound.js'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const home = read('player/src/HomePage.jsx')
const piano = read('player/src/christmas/ChristmasPiano.jsx')
const synth = read('player/src/christmas/christmas-piano-sound.js')
const css = read('player/src/christmas/christmas-piano.css')

assert.equal(PIANO_NOTES.length, 88, 'Piano completo de 88 semitonos')
assert.equal(PIANO_NOTES.filter(note => !note.black).length, 52, '52 teclas blancas')
assert.equal(PIANO_NOTES.filter(note => note.black).length, 36, '36 teclas negras')
assert.equal(PIANO_MIN_MIDI, 21)
assert.equal(PIANO_MAX_MIDI, 108)
assert.equal(NOTE_BY_ID.A0.midi, 21)
assert.equal(NOTE_BY_ID.C8.midi, 108)
assert.equal(CONCERT_A4_HZ, 440)
assert.equal(midiToFrequency(69), 440, 'La4 exactamente 440 Hz')
assert.equal(midiToFrequency(21), 27.5, 'La0 exactamente 27.5 Hz')
assert.ok(Math.abs(midiToFrequency(60) - 261.6255653) < .00001, 'Do4 afinado')
assert.ok(Math.abs(midiToFrequency(108) - 4186.0090448) < .00001, 'Do8 afinado')
for (const note of PIANO_NOTES) {
  assert.equal(note, NOTE_BY_MIDI[note.midi])
  assert.equal(note, NOTE_BY_ID[note.id])
  assert.equal(note.frequency, midiToFrequency(note.midi))
  assert.equal(note.octave, Math.floor(note.midi / 12) - 1)
  if (note.black) assert.ok(note.name.includes('bemol'), 'Sostenido con equivalencia bemol: ' + note.id)
}
assert.equal(new Set(PIANO_NOTES.map(note => note.id)).size, 88, 'Una nota por tecla')
assert.equal(PIANO_WHITE_KEY_WIDTH * 52, 1976, 'Ancho correcto de las 52 teclas blancas')
assert.equal(Object.keys(NOTE_BY_SHORTCUT).length, 24)
for (let octave = 0; octave <= 7; octave++) {
  const map = shortcutMapForOctave(octave)
  assert.ok(Object.keys(map).length > 0)
  for (const [code, note] of Object.entries(map)) {
    assert.ok(note.midi >= 21 && note.midi <= 108)
    assert.ok(shortcutForNote(note, octave), 'Nota accesible desde el teclado: ' + code)
  }
}
assert.equal(shortcutMapForOctave(0).KeyN.id, 'A0', 'El registro bajo incluye La0')
assert.equal(shortcutMapForOctave(7).KeyQ.id, 'C8', 'El registro alto incluye Do8')
assert.equal(CHRISTMAS_PIANO_SONGS.length, 3)
for (const song of CHRISTMAS_PIANO_SONGS) {
  assert.ok(song.melody.length >= 14)
  assert.ok(song.melody.every(step => NOTE_BY_ID[step.id]), song.name)
}
// Regresión musical: las teclas deben reproducir las melodías completas,
// no los fragmentos de la primera versión ni una nota a ritmo fijo.
const carolsById = Object.fromEntries(CHRISTMAS_PIANO_SONGS.map(song => [song.id, song]))
const phraseLines = song => {
  const groups = []
  let group = []
  for (const step of song.melody) {
    group.push(step.id)
    if (step.phraseEnd) { groups.push(group.join(' ')); group = [] }
  }
  assert.deepEqual(group, [], 'Todas las frases deben tener un cierre')
  return groups
}
const silentNight = carolsById['noche-de-paz']
assert.equal(silentNight.key, 'Do mayor')
assert.equal(silentNight.meter, '3/4')
assert.equal(silentNight.bars, 24)
assert.equal(silentNight.melody.length, 46)
assert.deepEqual(phraseLines(silentNight), [
  'G4 A4 G4 E4 G4 A4 G4 E4',
  'D5 D5 B4 C5 C5 G4',
  'A4 A4 C5 B4 A4 G4 A4 G4 E4',
  'A4 A4 C5 B4 A4 G4 A4 G4 E4',
  'D5 D5 F5 D5 B4 C5',
  'E5 C5 G4 E4 G4 F4 D4 C4',
], 'Noche de paz, melodía íntegra en Do mayor y cierre Do4')
assert.deepEqual(silentNight.melody.slice(0, 4).map(step => step.beats), [1.5, 0.5, 1, 3], 'Inicio con el puntillo y nota larga')

const jingleBells = carolsById.cascabel
assert.equal(jingleBells.key, 'Do mayor')
assert.equal(jingleBells.meter, '4/4')
assert.equal(jingleBells.bars, 16)
assert.equal(jingleBells.melody.length, 51)
assert.deepEqual(phraseLines(jingleBells), [
  'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4',
  'F4 F4 F4 F4 F4 E4 E4 E4 E4 E4 D4 D4 E4 D4 G4',
  'E4 E4 E4 E4 E4 E4 E4 G4 C4 D4 E4',
  'F4 F4 F4 F4 F4 E4 E4 E4 E4 G4 G4 F4 D4 C4',
], 'Cascabel con el estribillo entero y los finales Sol4 / Do4')
assert.deepEqual(jingleBells.melody.slice(0, 3).map(step => step.beats), [1,1,2], 'La tercera nota de cada grupo se sostiene')
assert.equal(jingleBells.melody[9].beats, 0.5, 'Re breve antes del Mi largo')

for (const song of CHRISTMAS_PIANO_SONGS) {
  assert.equal(song.melody.reduce((sum, step) => sum + step.beats, 0), song.totalBeats, 'Duraciones completas: ' + song.name)
  assert.equal(song.totalBeats, song.bars * song.beatsPerBar, 'Compases sin tiempos perdidos: ' + song.name)
  assert.ok(song.bpm > 55 && song.bpm < 150, 'Tempo moderado y musical: ' + song.name)
  assert.ok(song.melody.every(step => Number.isFinite(step.beats) && step.beats > 0 && Number.isInteger(step.bar)), 'Cada nota tiene altura, duración y compás')
}
assert.match(piano, /const millisecondsPerBeat = 60000 \/ selected\.bpm/, 'El reproductor usa el tempo real de cada villancico')
assert.match(piano, /step\.beats \* millisecondsPerBeat/, 'La duración depende de la figura musical')
assert.doesNotMatch(piano, /step\.phraseEnd \? 540 : 330/, 'El ritmo plano anterior queda eliminado')
assert.match(piano, /song\.meter/, 'La interfaz indica el compás')

assert.match(home, /isChristmasSeason\(\) && <section className="aula-piano-invite"/)
assert.match(home, /React\.lazy\(\(\) => import\('\.\/christmas\/ChristmasPiano\.jsx'\)\)/)
assert.match(piano, /onPointerDown/, 'Piano acepta ratón y pantalla táctil')
assert.match(piano, /onPointerCancel/, 'Cancela notas si se desplaza el dedo')
assert.match(piano, /shortcutMapForOctave/, 'Todos los registros desde el teclado físico')
assert.match(piano, /keyboardScrollRef/, '88 teclas con desplazamiento')
assert.match(piano, /scrollToNote\(nextNote\.midi/, 'Notas guiadas siempre visibles')
assert.match(piano, /document\.visibilityState === 'hidden'/)
assert.match(piano, /synthRef\.current\?\.dispose\(\)/)
assert.match(piano, /event\.key === 'Escape'/)
assert.match(piano, /index === 0\) play\(\)/, 'El audio inicia por gesto del usuario')
// Comprobación de ejecución Web Audio sin tarjeta de sonido: las oscilaciones
// fundamentales llegan a la frecuencia exacta, incluso en los extremos.
class FakeParam {
  value = 0
  setValueAtTime(value) { this.value = value }
  exponentialRampToValueAtTime(value) { this.value = value }
  setTargetAtTime(value) { this.value = value }
  cancelScheduledValues() {}
}
const startedOscillators = []
class FakeOscillator {
  frequency = new FakeParam()
  start() { startedOscillators.push(this) }
  stop() {}
  connect() {}
  disconnect() {}
}
class FakeGain {
  gain = new FakeParam()
  connect() {}
  disconnect() {}
}
class FakeAudioContext {
  currentTime = 0
  sampleRate = 48000
  state = 'running'
  destination = {}
  createOscillator() { return new FakeOscillator() }
  createGain() { return new FakeGain() }
  close() { return Promise.resolve() }
}
const savedWindow = globalThis.window
globalThis.window = { AudioContext: FakeAudioContext, setTimeout, clearTimeout }
try {
  const instrument = createPianoSound()
  instrument.start('la', 69)
  assert.equal(startedOscillators[0].frequency.value, 440, 'La4 debe emitirse a 440 Hz')
  const countBefore = startedOscillators.length
  instrument.start('do', 108)
  assert.ok(Math.abs(startedOscillators[countBefore].frequency.value - 4186.0090448) < .00001, 'Do8 debe emitirse a 4186.01 Hz')
  instrument.stopAll()
  instrument.dispose()
} finally {
  if (savedWindow === undefined) delete globalThis.window
  else globalThis.window = savedWindow
}

assert.match(synth, /midiToFrequency\(midi\)/, 'Las frecuencias se derivan de la misma tabla de notas')
assert.match(synth, /window\.AudioContext \|\| window\.webkitAudioContext/)
assert.match(synth, /MAX_VOICES = 16/, 'Polifonía acotada')
assert.doesNotMatch(synth, /fetch\(|XMLHttpRequest|localStorage/, 'Sin descargas ni almacenamiento')
assert.match(css, /\.aula-piano-key\.is-black/)
assert.match(css, /\.aula-piano-register-bar/)
assert.match(css, /@media\(max-width:580px\)/)
assert.match(css, /prefers-reduced-motion:reduce/)
assert.equal(existsSync(new URL('../public/christmas/2026/Papa_Noel/ho-ho-ho.mp3', import.meta.url)), true, 'Audio previo de Papá Noel intacto')
console.log('AULA EI: piano de 88 teclas (52+36), afinación A4=440 Hz, C4/C8 exactas, registros, teclado, canciones, accesibilidad OK')