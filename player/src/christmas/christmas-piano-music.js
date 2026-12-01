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

// Fragmentos de melodías tradicionales y una melodía original de AULA EI.
function melody(source) {
  const notes = []
  for (const part of source.trim().split(/\s+/)) {
    if (part === '|') {
      if (notes.length) notes[notes.length - 1] = { ...notes[notes.length - 1], phraseEnd: true }
      continue
    }
    if (!NOTE_BY_ID[part]) throw new Error('Nota fuera del piano: ' + part)
    notes.push(Object.freeze({ id: part, phraseEnd: false }))
  }
  return Object.freeze(notes.map(Object.freeze))
}

export const CHRISTMAS_PIANO_SONGS = Object.freeze([
  Object.freeze({
    id: 'noche-de-paz', name: 'Noche de paz', note: 'Melodía tradicional · 1818',
    melody: melody('G4 A4 G4 E4 | G4 A4 G4 E4 | D5 D5 B4 | C5 C5 G4 | A4 A4 C5 B4 A4 G4 | A4 G4 E4'),
  }),
  Object.freeze({
    id: 'cascabel', name: 'Cascabel', note: 'Jingle Bells · 1857',
    melody: melody('E5 E5 E5 | E5 E5 E5 | E5 G5 C5 D5 E5 | F5 F5 F5 F5 F5 | E5 E5 E5 E5 | D5 D5 E5 D5 G5'),
  }),
  Object.freeze({
    id: 'aula-ei', name: 'Navidad en AULA EI', note: 'Melodía original de AULA EI',
    melody: melody('C5 E5 G5 E5 | F5 A5 G5 | E5 G5 C5 D5 | E5 D5 C5'),
  }),
])