import { useEffect, useState } from 'react'
import { getHolidayPhase, getNextHolidayCheckDelay } from './christmas-date.js'

// Cambia de etapa sin recargar AULA EI, incluso con una pestaña abierta.
// No depende del huso horario configurado en el dispositivo.
export function useHolidayPhase() {
  const [phase, setPhase] = useState(() => getHolidayPhase())

  useEffect(() => {
    let timer
    const sync = () => {
      window.clearTimeout(timer)
      setPhase(getHolidayPhase())
      timer = window.setTimeout(sync, getNextHolidayCheckDelay())
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  return phase
}
