// Edición 2026-2027. Todas las transiciones usan instantes absolutos UTC
// equivalentes a la hora de Colombia (UTC-5, sin horario de verano).
// El despliegue puede publicarse antes: nada estacional se ve antes del inicio.
export const HOLIDAY_BOUNDARIES = Object.freeze({
  start: Date.UTC(2026, 11, 1, 12, 0, 0),            // 01 dic 2026, 07:00 COT
  christmas: Date.UTC(2026, 11, 25, 5, 0, 0),       // 25 dic, 00:00 COT
  newYearCountdown: Date.UTC(2026, 11, 29, 5, 0, 0),// 29 dic, 00:00 COT
  newYear: Date.UTC(2027, 0, 1, 5, 0, 0),           // 01 ene 2027, 00:00 COT
  farewell: Date.UTC(2027, 0, 4, 5, 0, 0),          // 04 ene: sólo aviso
  end: Date.UTC(2027, 0, 5, 5, 0, 0),               // 05 ene: AULA EI normal
})

const transitions = Object.values(HOLIDAY_BOUNDARIES).sort((a, b) => a - b)
const timestamp = (now) => now instanceof Date ? now.getTime() : new Date(now).getTime()

export function getHolidayPhase(now = new Date()) {
  const time = timestamp(now)
  if (!Number.isFinite(time) || time < HOLIDAY_BOUNDARIES.start || time >= HOLIDAY_BOUNDARIES.end) return 'off'
  if (time < HOLIDAY_BOUNDARIES.christmas) return 'christmas-countdown'
  if (time < HOLIDAY_BOUNDARIES.newYearCountdown) return 'christmas-greeting'
  if (time < HOLIDAY_BOUNDARIES.newYear) return 'newyear-countdown'
  if (time < HOLIDAY_BOUNDARIES.farewell) return 'newyear-greeting'
  return 'newyear-only'
}

// Del 1 de diciembre al 3 de enero (inclusive) conserva todos los adornos.
export function isChristmasSeason(now = new Date()) {
  return ['christmas-countdown', 'christmas-greeting', 'newyear-countdown', 'newyear-greeting'].includes(getHolidayPhase(now))
}

export function isNewYearNoticeOnly(now = new Date()) {
  return getHolidayPhase(now) === 'newyear-only'
}

// Hora exacta del próximo cambio, con una comprobación cada minuto si el sitio
// permanece abierto. La transición se programa unos milisegundos después del
// límite para evitar que los relojes conserven el estado anterior.
export function getNextHolidayCheckDelay(now = new Date()) {
  const time = timestamp(now)
  if (!Number.isFinite(time)) return 1000
  const next = transitions.find((instant) => instant > time)
  return next ? Math.max(50, Math.min(60000, next - time + 30)) : 60000
}

function countdownTo(now, target) {
  const secondsLeft = Math.max(0, Math.ceil((target - timestamp(now)) / 1000))
  return {
    days: Math.floor(secondsLeft / 86400),
    hours: Math.floor((secondsLeft % 86400) / 3600),
    minutes: Math.floor((secondsLeft % 3600) / 60),
    seconds: secondsLeft % 60,
    arrived: secondsLeft === 0,
  }
}

// Conserva compatibilidad con el calendario de papel y las pruebas antiguas.
export function getChristmasCountdown(now = new Date()) {
  return { ...countdownTo(now, HOLIDAY_BOUNDARIES.christmas), year: 2026 }
}

export function getHolidayCountdown(now = new Date()) {
  const phase = getHolidayPhase(now)
  const isNewYear = phase.startsWith('newyear')
  const target = isNewYear ? HOLIDAY_BOUNDARIES.newYear : HOLIDAY_BOUNDARIES.christmas
  return {
    ...countdownTo(now, target),
    phase,
    kind: isNewYear ? 'newyear' : 'christmas',
    targetLabel: isNewYear ? '1 de enero de 2027' : '25 de diciembre de 2026',
    year: isNewYear ? 2027 : 2026,
  }
}
