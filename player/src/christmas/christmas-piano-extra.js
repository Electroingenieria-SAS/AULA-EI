// Melodías tradicionales de dominio público, en ediciones monofónicas didácticas.
// Las ALTURAS siguen las partituras de referencia; la distribución rítmica es
// simplificada para principiantes y no afirma reproducir una grabación concreta.
// Fuentes: https://playablenotes.com/easy-piano/{deck-the-halls,we-wish-you-a-merry-christmas,o-christmas-tree,the-first-noel,joy-to-the-world,good-king-wenceslas}
// https://funsoft.app/piano/carol/ (contrastada con partituras históricas).
import { NOTE_BY_ID } from './christmas-piano-music.js'

const PITCHES = { C:0,D:2,E:4,F:5,G:7,A:9,B:11 }

function toNotes(source) {
  let previous = null
  return source.trim().split(/\s+/).map(token => {
    const match = /^([A-G])(#|b)?([0-8])?$/.exec(token)
    if (!match) throw new Error('Nota desconocida: ' + token)
    const [ , letter, modifier, octave] = match
    const pitch = (PITCHES[letter] + (modifier === '#' ? 1 : modifier === 'b' ? -1 : 0) + 12) % 12
    let midi
    if (octave !== undefined) midi = (Number(octave) + 1) * 12 + pitch
    else {
      const candidates = Array.from({ length: 6 }, (_, i) => (i + 2) * 12 + pitch).filter(value => value >= 21 && value <= 108)
      midi = candidates.reduce((best, current) => Math.abs(current - previous) < Math.abs(best - previous) ? current : best, candidates[0])
    }
    const note = Object.values(NOTE_BY_ID).find(item => item.midi === midi)
    if (!note) throw new Error('Nota fuera del piano: ' + token)
    previous = midi
    return note.id
  })
}

function beatPattern(count, meter) {
  if (count <= 0 || count > meter * 4) throw new Error('Cantidad inválida de notas por compás')
  // Se reparten los tiempos en cuartos de pulso, sin silencios artificiales.
  const units = new Array(count).fill(1)
  let remaining = meter * 4 - count
  while (remaining > 0) {
    // Alargamos notas cadenciales; se prioriza el último tiempo del compás.
    const order = [count - 1,0,...Array.from({length:Math.max(0,count - 2)},(_,i)=>i+1)]
    for (const idx of order) {
      if (!remaining) break
      units[idx] += 1
      remaining--
    }
  }
  return units.map(x=>x/4)
}

function buildSong({ id, name, note, key, meter, bpm, reference, phrases }) {
  const beatsPerBar = Number(meter.split('/')[0]);
  const steps = []
  let bar = 1
  for (const [source, bars] of phrases) {
    const notes = toNotes(source)
    if (notes.length < bars) throw new Error('Muy pocas notas para las frases de ' + name)
    let cursor = 0
    for (let i = 0; i < bars; i++) {
      const count = Math.floor(notes.length / bars) + (i < notes.length % bars ? 1 : 0)
      const values = beatPattern(count, beatsPerBar)
      for (let j = 0; j < count; j++) {
        const final = (i === bars - 1 && j === count - 1)
        steps.push(Object.freeze({id:notes[cursor++], beats: values[j], bar, phraseEnd:final}))
      }
      bar++
    }
  }
  return Object.freeze({
    id, name, note, key, meter, bpm, beatsPerBar, reference,
    melody: Object.freeze(steps), bars: bar - 1, totalBeats: (bar-1)*beatsPerBar,
    teachingRhythm:true,
  })
}

// Ediciones educativas de melodías tradicionales. Los compases y pulsos están
// simplificados, pero las alturas y la secuencia de cada frase están revisadas.
export const ADDITIONAL_CAROLS = Object.freeze([
  buildSong({
    id:'deck-the-halls', name:'Adornemos nuestras casas',
    note:'Deck the Halls · villancico galés · melodía en Do, ritmo didáctico', key:'Do mayor', meter:'4/4',bpm:102,
    reference:'https://playablenotes.com/easy-piano/deck-the-halls',
    phrases:[
      ['G4 F E D C D E C D E F D E D C B3 C4',4],
      ['G4 F E D C D E C D E F D E D C B3 C4',4],
      ['D4 E F D E F G D E F# G A B C5 B4 A G',4],
      ['G4 F E D C D E C A4 A A A G F E D C4',4],
    ],
  }),
  buildSong({
    id:'we-wish', name:'Te deseamos feliz Navidad',
    note:'We Wish You a Merry Christmas · villancico tradicional · melodía en Do', key:'Do mayor',meter:'3/4',bpm:104,
    reference:'https://playablenotes.com/easy-piano/we-wish-you-a-merry-christmas',
    phrases:[
      ['G4 C5 C D C B4 A A A D5 D E D C5',4],
      ['B4 G G E E F E D C4 A4 G G A D5 B4',5],
      ['C5 G4 C5 C C B4 B C5 B4 A4',3],
      ['G4 D5 E D C5 G4 G G G A D5 B4 C5',6],
    ],
  }),
  buildSong({
    id:'o-christmas-tree', name:'Árbol de Navidad',
    note:'O Tannenbaum · tradición alemana · melodía en Sol',key:'Sol mayor',meter:'3/4',bpm:90,
    reference:'https://playablenotes.com/easy-piano/o-christmas-tree',
    phrases:[
      ['D4 G G G A B B B B A B C5 F#4 A G',4],
      ['D5 D B4 E5 D D C C C C A4 D5 C C B B D4',5],
      ['G4 G G A B B B B A B C5 F#4 A G',4],
    ],
  }),
  buildSong({
    id:'first-noel',name:'El primer Noel',note:'The First Noel · tradición inglesa · melodía en Do',key:'Do mayor',meter:'3/4',bpm:84,
    reference:'https://playablenotes.com/easy-piano/the-first-noel',
    phrases:[
      ['E4 D C D E F G A B C5 B A G4 A B C5 B A G4 A B C5 G4 F E',8],
      ['E4 D C D E F G A B C5 B A G4 A B C5 B A G4 A B C5 G4 F E',8],
      ['E4 D C D E F G C5 B4 A A G4 G C5 B4 A G A B C5 G4 F E4',9],
    ],
  }),
  buildSong({
    id:'joy-world',name:'Alegría para el mundo',note:'Joy to the World · melodía en Do',key:'Do mayor',meter:'4/4',bpm:112,
    reference:'https://playablenotes.com/easy-piano/joy-to-the-world',
    phrases:[
      ['C5 B4 A G F4 E D C4 G4 A A B B',4],
      ['C5 C C B4 A G G F E C5 C B4 A G G F E E',5],
      ['E4 E E E F G F E D D D D E F E D E C5',5],
      ['A4 G F E F E D C4',5],
    ],
  }),
  buildSong({
    id:'wenceslas',name:'El buen rey Wenceslao',note:'Good King Wenceslas · melodía medieval en Do',key:'Do mayor',meter:'4/4',bpm:100,
    reference:'https://playablenotes.com/easy-piano/good-king-wenceslas',
    phrases:[
      ['C5 C C D C C G4 A G A B C5 C',4],
      ['C5 C C D C C G4 A G A B C5 C',4],
      ['G5 F E D E D C5 A4 G A B C5 C',4],
      ['G4 G A B C5 C D G5 F E D C5 F C5',5],
    ],
  }),
  buildSong({
    id:'angels-high',name:'Ángeles cantando están',note:'Gloria in excelsis Deo · tradicional francés · melodía en Fa',key:'Fa mayor',meter:'4/4',bpm:100,
    reference:'https://playablenotes.com/easy-piano/angels-we-have-heard-on-high',
    phrases:[
      ['A4 A A C5 C Bb4 A A G A C5 A G F4',4],
      ['A4 A A C5 C Bb4 A A G A C5 A G F4',4],
      ['C5 D C Bb4 A Bb C5 Bb4 A G A Bb A G F4 G C5 C F4 G A Bb A G C5 D C Bb4 A Bb C5 Bb4 A G A Bb A G F4 G C5 C F4 G A Bb A G F4',9],
    ],
  }),
])

// Obras de autor aún protegidas: no incluyen una reproducción copiada.
// Se habilita practicar con material MIDI aportado y autorizado por el usuario.
export const AUTHORIZED_MIDI_TITLES = Object.freeze([
  Object.freeze({
    id:'mi-burrito-sabanero', name:'Mi burrito sabanero', author:'Hugo Blanco',
    note:'Aguinaldo venezolano · carga una partitura MIDI que tengas autorización para usar',
  }),
  Object.freeze({
    id:'el-tamborilero', name:'El tamborilero (El niño del tambor)', author:'Katherine K. Davis y adaptadores',
    note:'Canción navideña del siglo XX · carga una partitura MIDI que tengas autorización para usar',
  }),
])
