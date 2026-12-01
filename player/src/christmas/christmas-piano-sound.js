import { midiToFrequency, PIANO_MAX_MIDI, PIANO_MIN_MIDI } from './christmas-piano-music.js'

// Piano polifónico: fundamentales exactamente en temperamento igual (A4=440 Hz).
// Envolvente de martillo y parciales breves por encima del fundamental. Sin audio remoto.
export function createPianoSound() {
  let ctx = null
  let output = null
  let volume = 0.72
  const voices = new Map()
  const timers = new Map()
  const MAX_VOICES = 16

  function init() {
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return false
      ctx = new AudioContextClass()
      output = ctx.createGain()
      output.gain.value = volume * 0.24
      output.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return true
  }

  function stop(token) {
    const timer = timers.get(token)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timers.delete(token)
    }
    const voice = voices.get(token)
    if (!voice || !ctx) return
    voices.delete(token)
    const now = ctx.currentTime
    voice.envelopes.forEach(gain => {
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0.00001, now, 0.045)
    })
    voice.oscillators.forEach(osc => {
      try { osc.stop(now + 0.32) } catch { /* released */ }
    })
  }

  function start(token, midi) {
    if (!Number.isInteger(midi) || midi < PIANO_MIN_MIDI || midi > PIANO_MAX_MIDI) return
    if (voices.has(token)) stop(token)
    if (!init()) return
    if (voices.size >= MAX_VOICES) stop(voices.keys().next().value)
    const now = ctx.currentTime
    const frequency = midiToFrequency(midi)
    const oscillators = []
    const envelopes = []
    const nyquist = ctx.sampleRate / 2
    // Harmonic powers shape a warmer struck-key sound; no detuning of the pitch.
    const partials = [
      [1, 0.64, 1.9], [2, 0.19, 0.57], [3, 0.105, 0.30],
      [4, 0.058, 0.16], [5, 0.028, 0.09],
    ]
    for (const [harmonic, level, decay] of partials) {
      if (frequency * harmonic >= nyquist * 0.9) continue
      const oscillator = ctx.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(frequency * harmonic, now)
      const envelope = ctx.createGain()
      envelope.gain.setValueAtTime(0.00001, now)
      envelope.gain.exponentialRampToValueAtTime(level * 0.27, now + 0.008)
      envelope.gain.setTargetAtTime(0.00001, now + 0.016, decay)
      oscillator.connect(envelope)
      envelope.connect(output)
      oscillator.onended = () => {
        try { oscillator.disconnect(); envelope.disconnect() } catch { /* already disposed */ }
      }
      oscillator.start(now)
      // Auto-stop after the audible decay, even if the key remains held.
      oscillator.stop(now + Math.max(0.75, decay * 7))
      oscillators.push(oscillator)
      envelopes.push(envelope)
    }
    voices.set(token, { oscillators, envelopes })
  }

  function playTimed(token, midi, milliseconds) {
    start(token, midi)
    const timer = window.setTimeout(() => {
      timers.delete(token)
      stop(token)
    }, Math.max(40, Number(milliseconds) || 220))
    timers.set(token, timer)
  }

  function setVolume(level) {
    volume = Math.max(0, Math.min(1, Number(level) || 0))
    if (ctx && output) output.gain.setTargetAtTime(volume * 0.24, ctx.currentTime, 0.02)
  }

  function stopAll() {
    for (const token of [...voices.keys()]) stop(token)
    for (const timer of timers.values()) window.clearTimeout(timer)
    timers.clear()
  }

  function dispose() {
    stopAll()
    if (ctx) void ctx.close().catch(() => {})
    ctx = null
    output = null
  }

  return { start, stop, playTimed, stopAll, setVolume, dispose }
}