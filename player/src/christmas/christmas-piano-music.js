// Teclado cromático completo, 88 teclas (A0–C8), temperamento igual de 12 tonos.
// Referencia de concierto: La4 = 440 Hz; cada semitono = factor 2^(1/12).
export const PIANO_MIN_MIDI = 21
export const PIANO_MAX_MIDI = 108
export const PIANO_WHITE_KEY_WIDTH = 38
export const CONCERT_A4_HZ = 440
const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SPANISH = ['Do', 'Do sostenido', 'Re', 'Re sostenido', 'Mi', 'Fa', 'Fa sostenido', 'Sol', 'Sol sostenido', 'La', 'La sostenido', 'Si']
const FLATS = { 1: 'Re bemol', 3: 'Mi bemol', 6: 'Sol bemol', 8: 'La bemol', 10: 'Si bemol' }
const DISPLAY = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si']
const NOTE_LETTERS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']

// 24 teclas físicas simultáneas, reasignables al registro visible (C1–C7).
export const SHORTCUTS = Object.freeze([
  ['KeyZ', 'Z'], ['KeyS', 'S'], ['KeyX', 'X'], ['KeyD', 'D'],
  ['KeyC', 'C'], ['KeyV', 'V'], ['KeyG', 'G'], ['KeyB', 'B'],
  ['KeyH', 'H'], ['KeyN', 'N'], ['KeyJ', 'J'], ['KeyM', 'M'],
  ['KeyQ', 'Q'], ['Digit2', '2'], ['KeyW', 'W'], ['Digit3', '3'],
  ['KeyE', 'E'], ['KeyR', 'R'], ['Digit5', '5'], ['KeyT', 'T'],
  ['Digit6', '6'], ['KeyY', 'Y'], ['Digit7', '7'], ['KeyU', 'U'],
].map(pair => Object.freeze(pair)))

export function midiToFrequency(midi, referenceHz = CONCERT_A4_HZ) {
  if (!Number.isFinite(midi) || !Number.isFinite(referenceHz) || referenceHz <= 0) throw new RangeError('Nota o referencia de afinación inválida')
  return referenceHz * Math.pow(2, (midi - 69) / 12)
}

let whiteBefore = 0
export const PIANO_NOTES = Object.freeze(Array.from({ length: PIANO_MAX_MIDI - PIANO_MIN_MIDI + 1 }, (_, index) => {
  const midi = PIANO_MIN_MIDI + index
  const pitch = midi % 12
  const octave = Math.floor(midi / 12) - 1
  const black = PITCHES[pitch].includes('#')
  if (!black) whiteBefore++
  const key = PITCHES[pitch] + octave
  return Object.freeze({
    id: key, midi, octave, pitch,
    name: `${SPANISH[pitch]} ${octave}${FLATS[pitch] ? ` / ${FLATS[pitch]} ${octave}` : ''}`,
    shortName: DISPLAY[pitch] + octave,
    internationalName: NOTE_LETTERS[pitch] + octave,
    frequency: midiToFrequency(midi),
    black, whiteBefore,
  })
}))
export const NOTE_BY_ID = Object.freeze(Object.fromEntries(PIANO_NOTES.map(note => [note.id, note])))
export const NOTE_BY_MIDI = Object.freeze(Object.fromEntries(PIANO_NOTES.map(note => [note.midi, note])))

export function shortcutMapForOctave(octave) {
  const number = Math.max(0, Math.min(7, Number.isFinite(Number(octave)) ? Number(octave) : 4))
  const firstMidi = 12 * (number + 1)
  return Object.freeze(Object.fromEntries(SHORTCUTS.flatMap(([code], index) => {
    const note = NOTE_BY_MIDI[firstMidi + index]
    return note ? [[code, note]] : []
  })))
}
export function shortcutForNote(note, octave) {
  if (!note) return ''
  const offset = note.midi - 12 * (Number(octave) + 1)
  return SHORTCUTS[offset]?.[1] || ''
}
// Retrocompatibilidad con el registro original C4–B5.
export const NOTE_BY_SHORTCUT = shortcutMapForOctave(4)

// Transcripciones monofónicas de las melodías de dominio público.
// Duración en pulsos de negra (1 = negra, 0.5 = corchea, 1.5 = negra con puntillo).
// Las versiones educativas están en Do mayor; el piano permanece a 440 Hz.
// Referencias de secuencias, octavas y compases (consultadas 2026-12-01):
// Noche de paz: https://playablenotes.com/easy-piano/silent-night (versión para principiantes en Do)
// Cascabel: https://onlinepianokeyboard.com/songs/jingle-bells (estribillo en Do)
function melody(source, beatsPerBar) {
  const notes = []
  let elapsed = 0
  for (const part of source.trim().split(/\s+/)) {
    if (part === '|') {
      if (!notes.length) throw new Error('Frase sin notas')
      const previous = notes.pop()
      notes.push(Object.freeze({ ...previous, phraseEnd: true }))
      continue
    }
    const [id, rawBeats] = part.split(':')
    const beats = Number(rawBeats)
    if (!NOTE_BY_ID[id]) throw new Error('Nota fuera del piano: ' + id)
    if (!Number.isFinite(beats) || beats <= 0 || beats > 6 || Math.round(beats * 2) !== beats * 2) {
      throw new Error('Duración rítmica inválida: ' + part)
    }
    notes.push(Object.freeze({
      id, beats,
      bar: Math.floor((elapsed + 1e-8) / beatsPerBar) + 1,
      phraseEnd: false,
    }))
    elapsed += beats
  }
  if (elapsed % beatsPerBar !== 0) throw new Error('La melodía no completa sus compases')
  return Object.freeze({ notes: Object.freeze(notes), bars: elapsed / beatsPerBar, totalBeats: elapsed })
}

// Noche de paz: melodía íntegra de la estrofa, no el fragmento anterior.
// Partitura pedagógica en Do mayor (3/4), 24 compases: la versión en Si♭ mayor
// de los himnarios es una transposición distinta, no una desafinación.
const SILENT_NIGHT = melody(`
  G4:1.5 A4:0.5 G4:1 E4:3 G4:1.5 A4:0.5 G4:1 E4:3 |
  D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 |
  A4:2 A4:1 C5:2 B4:1 A4:2 G4:1 A4:1 G4:1 E4:1 |
  A4:2 A4:1 C5:2 B4:1 A4:2 G4:1 A4:1 G4:1 E4:1 |
  D5:2 D5:1 F5:2 D5:1 B4:2 C5:1 |
  E5:2 C5:1 G4:1.5 E4:0.5 G4:1 F4:2 D4:1 C4:6 |
`, 3)

// Jingle Bells: el estribillo de cuatro líneas, con sus dos finales diferentes.
// Los Do/Re/Mi/Fa/Sol son de la cuarta octava (Do central = Do4).
const JINGLE_BELLS = melody(`
  E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 |
  F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 |
  E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 |
  F4:1 F4:1 F4:1 F4:1 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4 |
`, 4)

// Composición creada para AULA EI; conserva las alturas originales y ahora
// distribuye sus valores en compases musicales regulares.
const AULA_EI = melody(`
  C5:1 E5:1 G5:1 E5:1 |
  F5:1 A5:1 G5:2 |
  E5:1 G5:1 C5:1 D5:1 |
  E5:1 D5:1 C5:2 |
`, 4)

export const CHRISTMAS_PIANO_SONGS = Object.freeze([
  Object.freeze({
    id: 'noche-de-paz', name: 'Noche de paz',
    note: 'Melodía completa de la estrofa · arreglo didáctico en Do mayor',
    key: 'Do mayor', meter: '3/4', beatsPerBar: 3, bpm: 84,
    melody: SILENT_NIGHT.notes, bars: SILENT_NIGHT.bars, totalBeats: SILENT_NIGHT.totalBeats,
  }),
  Object.freeze({
    id: 'cascabel', name: 'Cascabel',
    note: 'Jingle Bells · estribillo completo · Do mayor',
    key: 'Do mayor', meter: '4/4', beatsPerBar: 4, bpm: 108,
    melody: JINGLE_BELLS.notes, bars: JINGLE_BELLS.bars, totalBeats: JINGLE_BELLS.totalBeats,
  }),
  Object.freeze({
    id: 'aula-ei', name: 'Navidad en AULA EI',
    note: 'Melodía original · ritmo organizado en compases',
    key: 'Do mayor', meter: '4/4', beatsPerBar: 4, bpm: 100,
    melody: AULA_EI.notes, bars: AULA_EI.bars, totalBeats: AULA_EI.totalBeats,
  }),
])