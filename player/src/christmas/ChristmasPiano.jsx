import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronLeft, ChevronRight, Headphones, Music2, RotateCcw, Volume2, VolumeX, X } from 'lucide-react'
import { CHRISTMAS_PIANO_SONGS, NOTE_BY_ID, NOTE_BY_MIDI, PIANO_NOTES, PIANO_WHITE_KEY_WIDTH, shortcutMapForOctave, shortcutForNote } from './christmas-piano-music.js'
import { createPianoSound } from './christmas-piano-sound.js'
import { ADDITIONAL_CAROLS, AUTHORIZED_MIDI_TITLES } from './christmas-piano-extra.js'
import { parseAuthorizedMidi } from './christmas-piano-midi.js'
import './christmas-piano.css'
import './christmas-piano-catalog.css'

const WHITE_KEYS = PIANO_NOTES.filter(note => !note.black)
const BLACK_KEYS = PIANO_NOTES.filter(note => note.black)
const FIRST_SONG = CHRISTMAS_PIANO_SONGS[0]
const MIDI_SONG_OPTIONS = AUTHORIZED_MIDI_TITLES.map(title => Object.freeze({
  ...title, key:'', meter:'', bpm:0, bars:0, beatsPerBar:4, totalBeats:0,
  melody:Object.freeze([]), requiresUpload:true,
}))
const SONG_CATALOG = Object.freeze([...CHRISTMAS_PIANO_SONGS, ...ADDITIONAL_CAROLS, ...MIDI_SONG_OPTIONS])
const REGISTERS = Object.freeze(Array.from({ length: 8 }, (_, octave) => ({ octave, label: octave === 0 ? 'La0–Si1 · graves' : `Do${octave}–${octave === 7 ? 'Do8' : `Si${octave + 1}`}` })))

function PianoKey({ note, shortcut, isActive, isTarget, onBegin, onEnd }) {
  return <button
    className={'aula-piano-key ' + (note.black ? 'is-black' : 'is-white') + (isActive ? ' is-pressed' : '') + (isTarget ? ' is-next' : '')}
    type="button"
    aria-label={'Tocar ' + note.name + (isTarget ? ', siguiente nota del villancico' : '')}
    aria-pressed={isActive}
    style={note.black ? { '--aula-piano-boundary': `${note.whiteBefore * PIANO_WHITE_KEY_WIDTH}px` } : undefined}
    title={note.name + ' · ' + note.internationalName + ' · ' + note.frequency.toFixed(2) + ' Hz' + (shortcut ? ' · teclado ' + shortcut : '')}
    onPointerDown={(event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return
      if (event.pointerType === 'mouse') {
        event.preventDefault()
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* browser fallback */ }
      }
      onBegin(note, 'p:' + event.pointerId)
    }}
    onPointerUp={(event) => onEnd('p:' + event.pointerId)}
    onPointerCancel={(event) => onEnd('p:' + event.pointerId)}
    onPointerLeave={(event) => { if (event.pointerType !== 'mouse') onEnd('p:' + event.pointerId) }}
    onLostPointerCapture={(event) => onEnd('p:' + event.pointerId)}
    onClick={(event) => {
      // Enter/Space can activate the key without a pointer.
      if (event.detail !== 0) return
      const token = 'a11y:' + note.id
      onBegin(note, token)
      window.setTimeout(() => onEnd(token), 220)
    }}
  >
    <span className="aula-piano-key__note" aria-hidden="true">{note.shortName}</span>
    {shortcut && <kbd aria-hidden="true">{shortcut}</kbd>}
  </button>
}

/** A small seasonal instrument. Nothing plays until a user clicks/touches. */
export default function ChristmasPiano({ onClose }) {
  const [mode, setMode] = useState('guide')
  const [songId, setSongId] = useState(FIRST_SONG.id)
  const [customScores, setCustomScores] = useState({})
  const [importError, setImportError] = useState('')
  const [progress, setProgress] = useState(0)
  const [active, setActive] = useState([])
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(72)
  const [register, setRegister] = useState(4)
  const [lastNote, setLastNote] = useState(NOTE_BY_ID.A4)
  const [feedback, setFeedback] = useState('Toca la tecla iluminada para comenzar.')
  const [demoPlaying, setDemoPlaying] = useState(false)
  const [demoNoteId, setDemoNoteId] = useState('')

  const dialogRef = useRef(null)
  const keyboardScrollRef = useRef(null)
  const closeButtonRef = useRef(null)
  const closeCallbackRef = useRef(onClose)
  closeCallbackRef.current = onClose
  const synthRef = useRef(null)
  const heldRef = useRef(new Map())
  const modeRef = useRef(mode)
  const songRef = useRef(FIRST_SONG)
  const progressRef = useRef(0)
  const mutedRef = useRef(false)
  const demoRef = useRef(false)
  const demoTimersRef = useRef([])
  const volumeRef = useRef(0.72)
  const shortcutMap = useMemo(() => shortcutMapForOctave(register), [register])
  const shortcutMapRef = useRef(shortcutMap)
  shortcutMapRef.current = shortcutMap

  const song = customScores[songId] || SONG_CATALOG.find(item => item.id === songId) || FIRST_SONG
  songRef.current = song
  const isComplete = mode === 'guide' && song.melody.length > 0 && progress >= song.melody.length
  const nextNote = !isComplete && mode === 'guide' ? NOTE_BY_ID[song.melody[progress]?.id] : null

  const scrollToNote = useCallback((midi, smooth = true) => {
    const scroller = keyboardScrollRef.current
    const note = NOTE_BY_MIDI[midi]
    if (!scroller || !note) return
    const position = (note.whiteBefore - 0.5) * PIANO_WHITE_KEY_WIDTH
    const left = Math.max(0, position - scroller.clientWidth / 2)
    scroller.scrollTo({ left, behavior: smooth ? 'smooth' : 'instant' })
  }, [])

  const getSynth = useCallback(() => {
    if (!synthRef.current) synthRef.current = createPianoSound()
    synthRef.current.setVolume(volumeRef.current)
    return synthRef.current
  }, [])

  const finishTouch = useCallback((token) => {
    if (!heldRef.current.has(token)) return
    heldRef.current.delete(token)
    synthRef.current?.stop(token)
    setActive([...new Set(heldRef.current.values())])
  }, [])

  const stopDemo = useCallback(() => {
    demoRef.current = false
    demoTimersRef.current.forEach(timer => window.clearTimeout(timer))
    demoTimersRef.current = []
    synthRef.current?.stopAll()
    heldRef.current.clear()
    setActive([])
    setDemoPlaying(false)
    setDemoNoteId('')
  }, [])

  const playManual = useCallback((note, token) => {
    if (heldRef.current.has(token)) return
    if (demoRef.current) stopDemo()
    heldRef.current.set(token, note.midi)
    setLastNote(note)
    setActive([...new Set(heldRef.current.values())])
    if (!mutedRef.current) {
      try { getSynth().start(token, note.midi) } catch { /* no audio support: guide still works */ }
    }
    if (modeRef.current !== 'guide') return
    const currentSong = songRef.current
    const index = progressRef.current
    if (index >= currentSong.melody.length) return
    const expected = currentSong.melody[index]?.id
    if (note.id === expected) {
      progressRef.current = index + 1
      setProgress(index + 1)
      setFeedback(index + 1 === currentSong.melody.length ? '¡Bravo! Completaste el villancico. 🎄' : '¡Muy bien! Sigue con la próxima nota.')
    } else {
      setFeedback('Casi. Busca la tecla ' + NOTE_BY_ID[expected].shortName + ' iluminada en dorado.')
    }
  }, [getSynth, stopDemo])

  const selectRegister = (next) => {
    const chosen = Math.max(0, Math.min(7, Number(next)))
    if (!Number.isInteger(chosen)) return
    stopDemo()
    setRegister(chosen)
    const first = chosen === 0 ? 21 : 12 * (chosen + 1)
    scrollToNote(first + (chosen === 7 ? 7 : 9))
  }

  const selectMode = (nextMode) => {
    stopDemo()
    modeRef.current = nextMode
    setMode(nextMode)
    setFeedback(nextMode === 'free' ? 'Improvisa tu propia melodía navideña.' : 'Toca la tecla iluminada para comenzar.')
  }

  const selectSong = (id) => {
    const item = SONG_CATALOG.find(song => song.id === id) || FIRST_SONG
    stopDemo()
    songRef.current = customScores[item.id] || item
    progressRef.current = 0
    setProgress(0)
    setSongId(item.id)
    setImportError('')
    setFeedback(item.requiresUpload && !customScores[item.id]
      ? 'Carga tu MIDI propio o autorizado para practicar esta canción.'
      : 'Toca la tecla iluminada para comenzar.')
  }

  const importMidi = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    const selectedId = songId
    const selected = MIDI_SONG_OPTIONS.find(item => item.id === selectedId)
    event.target.value = ''
    if (!selected) return
    setImportError('')
    try {
      if (file.size > 1024 * 1024) throw new Error('El archivo MIDI no puede superar 1 MB.')
      const imported = parseAuthorizedMidi(await file.arrayBuffer(), selected)
      stopDemo()
      if (songId === selectedId) songRef.current = imported
      setCustomScores(current => ({...current, [selectedId]: imported}))
      progressRef.current = 0
      setProgress(0)
      setFeedback('Partitura importada en este dispositivo: toca la tecla iluminada.')
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'No se pudo leer el archivo MIDI.')
    }
  }

  // La siguiente nota siempre queda visible aunque el teclado tenga 88 teclas.
  useEffect(() => {
    if (mode !== 'guide' || !nextNote || demoPlaying) return
    scrollToNote(nextNote.midi, progress === 0 ? false : true)
  }, [mode, progress, songId, nextNote?.midi, demoPlaying, scrollToNote])

  const replayGuide = () => {
    stopDemo()
    progressRef.current = 0
    setProgress(0)
    setFeedback('¡Una vez más! Empieza por la primera nota.')
  }

  const previewSong = () => {
    if (!songRef.current.melody.length) return
    if (demoRef.current) { stopDemo(); return }
    // This button is a direct user gesture, required by browser sound policies.
    if (mutedRef.current) { mutedRef.current = false; setMuted(false) }
    stopDemo()
    demoRef.current = true
    setDemoPlaying(true)
    const instrument = getSynth()
    const selected = songRef.current
    const millisecondsPerBeat = 60000 / selected.bpm
    let elapsed = 0
    selected.melody.forEach((step, index) => {
      // Respetamos negras, corcheas y notas con puntillo, en lugar del
      // intervalo fijo de 330 ms que deformaba los villancicos.
      const duration = Math.round(step.beats * millisecondsPerBeat)
      const startMilliseconds = Number.isFinite(step.onsetBeats)
        ? Math.round(step.onsetBeats * millisecondsPerBeat) : elapsed
      const play = () => {
        if (!demoRef.current) return
        const note = NOTE_BY_ID[step.id]
        setDemoNoteId(step.id)
        scrollToNote(note.midi, true)
        try { instrument.playTimed('demo:' + index, note.midi, Math.max(90, Math.round(duration * (step.phraseEnd ? 0.89 : 0.94)))) } catch { /* unsupported audio */ }
      }
      if (index === 0) play() // Web Audio inicia desde el gesto del usuario.
      else demoTimersRef.current.push(window.setTimeout(play, startMilliseconds))
      elapsed = Math.max(elapsed, startMilliseconds + duration)
    })
    demoTimersRef.current.push(window.setTimeout(() => {
      demoRef.current = false
      setDemoPlaying(false)
      setDemoNoteId('')
      demoTimersRef.current = []
    }, elapsed + 60))
  }

  useEffect(() => {
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeButtonRef.current?.focus()

    const onKeyDown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); closeCallbackRef.current(); return }
      if (event.key === 'Tab') {
        const controls = Array.from(dialogRef.current?.querySelectorAll('button:not(:disabled), select:not(:disabled), input:not(:disabled)') || [])
        if (!controls.length) return
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      const target = event.target
      if (target?.matches?.('input, select, textarea, [contenteditable="true"]')) return
      const note = shortcutMapRef.current[event.code]
      if (note) {
        event.preventDefault()
        playManual(note, 'k:' + event.code)
      }
    }
    const onKeyUp = (event) => {
      if (heldRef.current.has('k:' + event.code)) finishTouch('k:' + event.code)
    }
    const onWindowBlur = () => {
      stopDemo()
      synthRef.current?.stopAll()
      heldRef.current.clear()
      setActive([])
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onWindowBlur()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onWindowBlur)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onWindowBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      demoTimersRef.current.forEach(timer => window.clearTimeout(timer))
      demoTimersRef.current = []
      synthRef.current?.dispose()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [playManual, finishTouch, stopDemo])

  const keyProps = { onBegin: playManual, onEnd: finishTouch }
  return createPortal(
    <div className="aula-piano-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) closeCallbackRef.current()
    }}>
      <section ref={dialogRef} className="aula-piano-panel" role="dialog" aria-modal="true"
        aria-labelledby="aula-piano-title" aria-describedby="aula-piano-description">
        <header className="aula-piano-heading">
          <div className="aula-piano-heading__copy">
            <span className="aula-piano-eyebrow"><Music2 size={15} aria-hidden="true" /> AULA EI · EDICIÓN NAVIDEÑA 2026</span>
            <h2 id="aula-piano-title">El piano de <em>Navidad</em><span aria-hidden="true"> ✦</span></h2>
            <p id="aula-piano-description">Un pequeño rincón para crear música y compartir el espíritu navideño.</p>
          </div>
          <button ref={closeButtonRef} type="button" className="aula-piano-close" aria-label="Cerrar piano navideño" onClick={() => closeCallbackRef.current()}><X size={20}/></button>
        </header>

        <div className="aula-piano-workspace">
          <div className="aula-piano-modes" role="group" aria-label="Modo del piano">
            <button type="button" className={mode === 'guide' ? 'is-selected' : ''} aria-pressed={mode === 'guide'} onClick={() => selectMode('guide')}>Aprender villancicos</button>
            <button type="button" className={mode === 'free' ? 'is-selected' : ''} aria-pressed={mode === 'free'} onClick={() => selectMode('free')}>Tocar libremente</button>
          </div>

          <div className="aula-piano-score">
            <div className="aula-piano-score__intro">
              <span className="aula-piano-score__label">{mode === 'guide' ? 'PARTITURA INTERACTIVA' : 'MODO LIBRE'}</span>
              <div className="aula-piano-score__title">{mode === 'guide' ? song.name : 'Tu propia melodía'}</div>
              <span className="aula-piano-score__description">{mode === 'guide' ? song.note : 'Toca las teclas, combina notas y crea tu propio villancico.'}</span>
              {mode === 'guide' && song.melody.length > 0 && <span className="aula-piano-score__meter">{song.key} · {song.meter} · {song.bpm} BPM · {song.bars} compases{song.teachingRhythm ? ' · ritmo de práctica simplificado' : ''}</span>}
              {mode === 'guide' && song.reference && <a className="aula-piano-score__source" href={song.reference} target="_blank" rel="noopener noreferrer">Consultar partitura de referencia</a>}
            </div>
            {mode === 'guide' && <label className="aula-piano-song-label">
              <span>Elegir canción</span>
              <select value={songId} onChange={event => selectSong(event.target.value)}>
                <optgroup label="Villancicos de AULA EI">
                  {CHRISTMAS_PIANO_SONGS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </optgroup>
                <optgroup label="Tradicionales · melodías para practicar">
                  {ADDITIONAL_CAROLS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </optgroup>
                <optgroup label="Con partitura MIDI propia o autorizada">
                  {MIDI_SONG_OPTIONS.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </optgroup>
              </select>
            </label>}
          </div>

          {mode === 'guide' && song.requiresUpload && <section className="aula-piano-import" aria-label="Importar partitura autorizada">
            <h3>Aprender {song.name}</h3>
            <p>Esta canción tiene derechos de autor. Para tocar su melodía auténtica sin usar una copia no autorizada, selecciona un archivo MIDI que tengas derecho a utilizar. No se envía a ningún servidor.</p>
            <label className="aula-piano-import__file">Partitura MIDI (.mid)
              <input type="file" accept=".mid,.midi,audio/midi,audio/x-midi" onChange={importMidi} aria-label="Cargar partitura MIDI propia o autorizada"/>
            </label>
            {importError && <p className="aula-piano-import__error" role="alert">{importError}</p>}
            <small className="aula-piano-import__privacy">El archivo se interpreta únicamente en tu navegador y no queda guardado. Admite melodías MIDI de hasta 1 MB.</small>
          </section>}
          {mode === 'guide' && song.melody.length > 0 ? <div className="aula-piano-guidance">
            <div className="aula-piano-guidance__step">
              <span>{isComplete ? <Check size={17} aria-hidden="true"/> : 'SIGUIENTE NOTA'}</span>
              <strong>{isComplete ? '¡Completado!' : nextNote?.shortName || '—'}</strong>
              {!isComplete && <small>Compás {song.melody[progress]?.bar} de {song.bars} · {song.melody[progress]?.beats} tiempo(s)</small>}
              {!isComplete && <ChevronRight size={17} aria-hidden="true"/>}
            </div>
            <div className="aula-piano-guidance__progress">
              <span>{progress} de {song.melody.length} notas</span>
              <div role="progressbar" aria-label="Progreso del villancico" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={song.melody.length}>
                <i style={{ width: progress / song.melody.length * 100 + '%' }}/>
              </div>
              <p role="status" aria-live="polite">{feedback}</p>
              <small className="aula-piano-guidance__hint">La práctica comprueba alturas; «Escuchar» reproduce también las duraciones de la partitura.</small>
            </div>
            <div className="aula-piano-guidance__upcoming" aria-label="Próximas notas">
              {song.melody.slice(progress, progress + 5).map((step, index) => <span className={index === 0 ? 'is-current' : ''} key={`${progress}-${index}`} title={`${step.beats} tiempo(s) · compás ${step.bar}`}>
                {NOTE_BY_ID[step.id].shortName}<small>{step.beats}t</small>
              </span>)}
            </div>
          </div> : mode === 'free' ? <div className="aula-piano-freedom" role="status">Puedes tocar varias teclas a la vez, como en un piano real. <span aria-hidden="true">♫</span></div> : null}

          <div className="aula-piano-register-bar" role="group" aria-label="Cambiar registro del piano">
            <span className="aula-piano-register-bar__intro">88 teclas · La0–Do8</span>
            <div className="aula-piano-register-bar__controls">
              <button type="button" onClick={() => selectRegister(register - 1)} disabled={register === 0} aria-label="Ir al registro más grave"><ChevronLeft size={16}/></button>
              <label>Registro para el teclado físico
                <select value={register} onChange={event => selectRegister(event.target.value)} aria-label="Registro del teclado físico">
                  {REGISTERS.map(item => <option key={item.octave} value={item.octave}>{item.label}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => selectRegister(register + 1)} disabled={register === 7} aria-label="Ir al registro más agudo"><ChevronRight size={16}/></button>
            </div>
            <span className="aula-piano-register-bar__pitch" aria-live="off">Última: <strong>{lastNote.shortName} · {lastNote.internationalName}</strong> <small>{lastNote.frequency.toFixed(2)} Hz</small></span>
          </div>

          <div className="aula-piano-instrument" aria-label="Piano completo de 88 teclas, afinado a La4 = 440 Hz">
            <div className="aula-piano-instrument__plate"><span>EI</span><strong>AULA PIANO</strong><small>CHRISTMAS EDITION</small></div>
            <div className="aula-piano-scroll" ref={keyboardScrollRef} tabIndex={0} aria-label="Piano completo; desplázate horizontalmente para recorrer las 88 teclas">
              <div className="aula-piano-keyboard" role="group" aria-label="Teclas desde La 0 hasta Do 8, con sostenidos y bemoles">
                <div className="aula-piano-white-keys">
                  {WHITE_KEYS.map(note => <PianoKey key={note.id} note={note}
                    isActive={active.includes(note.midi) || demoNoteId === note.id}
                    isTarget={mode === 'guide' && !demoPlaying && nextNote?.id === note.id}
                    shortcut={shortcutForNote(note, register)}
                    {...keyProps}/>)}
                </div>
                <div className="aula-piano-black-keys">
                  {BLACK_KEYS.map(note => <PianoKey key={note.id} note={note}
                    isActive={active.includes(note.midi) || demoNoteId === note.id}
                    isTarget={mode === 'guide' && !demoPlaying && nextNote?.id === note.id}
                    shortcut={shortcutForNote(note, register)}
                    {...keyProps}/>)}
                </div>
              </div>
            </div>
            <div className="aula-piano-instrument__base" aria-hidden="true"><i/><i/><i/></div>
          </div>

          <div className="aula-piano-bottom">
            <div className="aula-piano-note"><Music2 size={16} aria-hidden="true"/><span>Todas las notas naturales, sostenidas y bemoles. Desliza el piano o cambia de registro para tocar con las letras del computador. Afinación La4 = 440 Hz.</span></div>
            <div className="aula-piano-controls">
              <button type="button" className="aula-piano-icon-button" aria-label={muted ? 'Activar sonido' : 'Silenciar piano'} title={muted ? 'Activar sonido' : 'Silenciar piano'} onClick={() => {
                if (!muted) synthRef.current?.stopAll()
                mutedRef.current = !muted
                setMuted(!muted)
              }}>{muted ? <VolumeX size={19}/> : <Volume2 size={19}/>}</button>
              <label className="aula-piano-volume"><span>Volumen</span><input type="range" min="0" max="100" step="1" value={volume} aria-label="Volumen del piano" onChange={event => {
                const next = Number(event.target.value)
                volumeRef.current = next / 100
                setVolume(next)
                synthRef.current?.setVolume(next / 100)
              }}/></label>
              {mode === 'guide' && <>
                <button type="button" className="aula-piano-text-button" onClick={replayGuide}><RotateCcw size={16} aria-hidden="true"/> Reiniciar</button>
                <button type="button" className="aula-piano-demo-button" aria-pressed={demoPlaying} disabled={song.melody.length === 0} onClick={previewSong}><Headphones size={17} aria-hidden="true"/>{demoPlaying ? 'Detener' : 'Escuchar'}</button>
              </>}
            </div>
          </div>
        </div>
        <footer className="aula-piano-footer"><span>Creado para compartir música, aprendizaje y buenos momentos.</span><span>AULA EI · 2026</span></footer>
      </section>
    </div>, document.body,
  )
}