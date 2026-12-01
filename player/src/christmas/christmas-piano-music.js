// Two octaves, C4–B5. All audio is synthesized locally in the browser.
const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SPANISH = ['Do', 'Do sostenido', 'Re', 'Re sostenido', 'Mi', 'Fa', 'Fa sostenido', 'Sol', 'Sol sostenido', 'La', 'La sostenido', 'Si']
// Physical-key mappings: lower octave Z–M, upper octave Q–U.
const SHORTCUTS = [
  ['KeyZ', 'Z'], ['KeyS', 'S'], ['KeyX', 'X'], ['KeyD', 'D'],
  ['KeyC', 'C'], ['KeyV', 'V'], ['KeyG', 'G'], ['KeyB', 'B'],
  ['KeyH', 'H'], ['KeyN', 'N'], ['KeyJ', 'J'], ['KeyM', 'M'],
  ['KeyQ', 'Q'], ['Digit2', '2'], ['KeyW', 'W'], ['Digit3', '3'],
  ['KeyE', 'E'], ['KeyR', 'R'], ['Digit5', '5'], ['KeyT', 'T'],
  ['Digit6', '6'], ['KeyY', 'Y'], ['Digit7', '7'], ['KeyU', 'U'],
]

let whiteBefore = 0
export const PIANO_NOTES = Object.freeze(Array.from({ length: 24 }, (_, index) => {
  const pitch = index % 12
  const black = PITCHES[pitch].includes('#')
  if (!black) whiteBefore += 1
  return Object.freeze({
    id: PITCHES[pitch] + String(4 + Math.floor(index / 12)),
    midi: 60 + index,
    name: SPANISH[pitch] + ' ' + (4 + Math.floor(index / 12)),
    shortName: SPANISH[pitch].replace(' sostenido', '♯'),
    black,
    whiteBefore,
    shortcutCode: SHORTCUTS[index][0],
    shortcut: SHORTCUTS[index][1],
  })
}))
export const NOTE_BY_ID = Object.freeze(Object.fromEntries(PIANO_NOTES.map(note => [note.id, note])))
export const NOTE_BY_SHORTCUT = Object.freeze(Object.fromEntries(PIANO_NOTES.map(note => [note.shortcutCode, note])))

// Melodies in the public domain (traditional, 1818 and 1857 respectively),
// plus one short original tune for Aula EI. A | marks a phrase ending.
function melody(source) {
  const parts = source.trim().split(/\s+/)
  const notes = []
  for (const part of parts) {
    if (part === '|') {
      if (notes.length) notes[notes.length - 1] = { ...notes[notes.length - 1], phraseEnd: true }
      continue
    }
    if (!NOTE_BY_ID[part]) throw new Error('Piano note outside supported range: ' + part)
    notes.push(Object.freeze({ id: part, phraseEnd: false }))
  }
  return Object.freeze(notes.map(Object.freeze))
}

export const CHRISTMAS_PIANO_SONGS = Object.freeze([
  Object.freeze({
    id: 'noche-de-paz', name: 'Noche de paz', note: 'Villancico tradicional · 1818',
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