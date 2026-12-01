// User-gesture-only, zero-download instrument. Voices are capped and cleaned up.
export function createPianoSound() {
  let ctx = null
  let output = null
  let volume = 0.72
  const voices = new Map()
  const timers = new Set()

  function init() {
    if (!ctx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return false
      ctx = new AudioContextClass()
      output = ctx.createGain()
      output.gain.value = volume * 0.34
      output.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return true
  }

  function stop(token) {
    const voice = voices.get(token)
    if (!voice || !ctx) return
    voices.delete(token)
    const time = ctx.currentTime
    voice.gain.gain.cancelScheduledValues(time)
    voice.gain.gain.setTargetAtTime(0.0001, time, 0.065)
    voice.oscillators.forEach(osc => {
      try { osc.stop(time + 0.35) } catch { /* already stopped */ }
    })
  }

  function start(token, midi) {
    if (voices.has(token)) stop(token)
    if (!init()) return
    if (voices.size >= 12) stop(voices.keys().next().value)
    const time = ctx.currentTime
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(0.27, time + 0.013)
    gain.gain.exponentialRampToValueAtTime(0.095, time + 0.23)
    gain.gain.exponentialRampToValueAtTime(0.018, time + 1.6)
    gain.connect(output)
    const baseFrequency = 440 * 2 ** ((midi - 69) / 12)
    const oscillators = [
      [1, 'triangle', 0.72],
      [2, 'sine', 0.18],
      [3, 'sine', 0.09],
    ].map(([multiple, shape, intensity]) => {
      const osc = ctx.createOscillator()
      const partialGain = ctx.createGain()
      osc.type = shape
      osc.frequency.value = baseFrequency * multiple
      partialGain.gain.value = intensity
      osc.connect(partialGain)
      partialGain.connect(gain)
      osc.start(time)
      return osc
    })
    voices.set(token, { gain, oscillators })
  }

  function playTimed(token, midi, milliseconds) {
    start(token, midi)
    const timer = window.setTimeout(() => {
      timers.delete(timer)
      stop(token)
    }, milliseconds)
    timers.add(timer)
  }

  function setVolume(level) {
    volume = Math.max(0, Math.min(1, Number(level)))
    if (ctx && output) output.gain.setTargetAtTime(volume * 0.34, ctx.currentTime, 0.025)
  }

  function stopAll() {
    timers.forEach(timer => window.clearTimeout(timer))
    timers.clear()
    for (const token of [...voices.keys()]) stop(token)
  }

  function dispose() {
    stopAll()
    if (ctx) void ctx.close().catch(() => {})
    ctx = null
    output = null
  }

  return { start, stop, playTimed, stopAll, setVolume, dispose }
}