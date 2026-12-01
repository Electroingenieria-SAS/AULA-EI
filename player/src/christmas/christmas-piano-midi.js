// Importación local de MIDI propio/autorizado. No red, ni almacenamiento.
// Importa la voz melódica de archivos Standard MIDI File 0/1 (PPQ).
import { NOTE_BY_MIDI } from './christmas-piano-music.js'

export function parseAuthorizedMidi(arrayBuffer, selectedTitle) {
  if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength < 32 || arrayBuffer.byteLength > 1024 * 1024) {
    throw new Error('Selecciona un MIDI válido, entre 32 bytes y 1 MB.')
  }
  const data = new Uint8Array(arrayBuffer)
  let p = 0
  const ensure = n => { if (n < 0 || p + n > data.length) throw new Error('Archivo MIDI incompleto.') }
  const byte = () => { ensure(1); return data[p++] }
  const word = () => (byte() << 8) | byte()
  const dword = () => ((byte() * 0x1000000) + (byte() << 16) + (byte() << 8) + byte()) >>> 0
  const text = n => { ensure(n); let s=''; for(let i=0;i<n;i++)s+=String.fromCharCode(byte());return s }
  const vlq = () => {
    let number = 0
    for(let i=0;i<4;i++) { const x=byte();number = (number << 7) | (x & 0x7f); if(!(x & 0x80))return number }
    throw new Error('Formato MIDI inválido: longitud variable demasiado grande.')
  }
  if (text(4) !== 'MThd') throw new Error('El archivo no es MIDI estándar.')
  const headerSize = dword()
  if (headerSize < 6 || headerSize > 64) throw new Error('Cabecera MIDI inválida.')
  const format = word(), trackCount = word(), division = word()
  if (format > 1 || trackCount < 1 || trackCount > 32 || (division & 0x8000) || division < 24) {
    throw new Error('Este MIDI debe ser formato 0/1 con pulsos musicales PPQ.')
  }
  p += headerSize - 6
  ensure(0)
  let tempo = 500000, numerator = 4, denominator = 4
  let totalEvents = 0
  const tracks = []
  for(let trackIndex=0;trackIndex<trackCount;trackIndex++) {
    if(text(4) !== 'MTrk') throw new Error('Falta una pista MIDI.')
    const length = dword(), end = p+length
    ensure(length)
    let tick=0, running=0, trackName=''
    const active = new Map(), finished=[]
    while(p<end) {
      if(++totalEvents>60000) throw new Error('El MIDI tiene demasiados eventos.')
      tick += vlq()
      let status=data[p]
      if (status & 0x80) { p++; if (status < 0xf0) running=status }
      else { status=running; if(!status)throw new Error('Evento MIDI sin estado válido.') }
      if (status === 0xff) {
        const kind=byte(), n=vlq();ensure(n)
        if(kind===0x03)trackName=text(n)
        else if(kind===0x51 && n===3){ const micro=(byte()<<16)|(byte()<<8)|byte(); if(micro>0 && tempo===500000)tempo=micro }
        else if(kind===0x58 && n>=2){ numerator=byte(); denominator=2**byte();p+=n-2 }
        else p+=n
        if(kind===0x2f){p=end;break}
        continue
      }
      if(status===0xf0||status===0xf7){const n=vlq();ensure(n);p+=n;running=0;continue}
      const type=status&0xf0,channel=status&0x0f
      if(type<0x80 || type>0xe0)throw new Error('Estado MIDI desconocido.')
      const a=byte(), b=(type===0xc0||type===0xd0)?0:byte()
      if(channel===9)continue // percussion is not a piano melody
      if(type===0x90 && b>0){
        const key=`${channel}:${a}`,stack=active.get(key)||[]
        stack.push(tick);active.set(key,stack)
      } else if(type===0x80 || (type===0x90 && b===0)){
        const key=`${channel}:${a}`,stack=active.get(key)
        if(stack?.length){const start=stack.shift();if(tick>start && NOTE_BY_MIDI[a])finished.push({midi:a,start,end:tick})}
      }
    }
    p=end
    tracks.push({trackName,notes:finished})
  }
  // Prefiere una pista de mano derecha/melodía. En archivos de una sola pista,
  // elige la nota superior de acordes que arranquen simultáneamente.
  const ranked=tracks.filter(t=>t.notes.length>=8).map(t=>{
    const midis=t.notes.map(n=>n.midi).sort((a,b)=>a-b)
    const median=midis[Math.floor(midis.length/2)]
    const named=/melod|right|soprano|treble|mano derecha|lead/i.test(t.trackName)
    return { ...t,score:(named?1000:0) + Math.min(t.notes.length,200) + median*2 }
  }).sort((a,b)=>b.score-a.score)
  if (!ranked.length) throw new Error('No se encontró una melodía tocable en el MIDI.')
  const sorted=ranked[0].notes.sort((a,b)=>a.start-b.start || b.midi-a.midi)
  const filtered=[]
  for(const n of sorted){
    if(filtered.length && Math.abs(n.start-filtered.at(-1).start) < division / 32) continue
    filtered.push(n)
    if(filtered.length >= 400)break
  }
  if(filtered.length<8)throw new Error('La pista seleccionada no contiene suficientes notas.')
  const first=filtered[0].start
  const beatsPerBar=Math.min(12,Math.max(2,numerator))
  const safeDenominator=Number.isInteger(Math.log2(denominator)) && denominator<=16 ? denominator : 4
  const factor=4/safeDenominator
  const midiNotes=filtered.map((entry,i)=>{
    const onsetBeats=Math.max(0,Math.round((entry.start-first)/division*4)/4)
    const beats=Math.max(.25,Math.min(8,Math.round((entry.end-entry.start)/division*4)/4))
    return Object.freeze({
      id:NOTE_BY_MIDI[entry.midi].id,beats,
      onsetBeats,bar:Math.floor(onsetBeats/(beatsPerBar*factor))+1,
      phraseEnd:i===filtered.length-1,
    })
  })
  const totalBeats=Math.max(1,...midiNotes.map(x=>x.onsetBeats+x.beats))
  const bpm=Math.min(180,Math.max(50,Math.round(60000000/tempo)))
  return Object.freeze({
    id:selectedTitle.id, name:selectedTitle.name,
    note:'Melodía MIDI propia o autorizada · importada localmente',
    key:'Partitura MIDI',meter:`${beatsPerBar}/${safeDenominator}`,
    bpm,bars:Math.max(1,Math.ceil(totalBeats/(beatsPerBar*factor))),totalBeats,
    beatsPerBar:beatsPerBar*factor,
    melody:Object.freeze(midiNotes), imported:true,
  })
}