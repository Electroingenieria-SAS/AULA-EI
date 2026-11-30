import assert from 'node:assert/strict'
import {
  getChristmasCountdown, getHolidayCountdown, getHolidayPhase,
  getNextHolidayCheckDelay, isChristmasSeason, isNewYearNoticeOnly,
} from '../player/src/christmas/christmas-date.js'

// Todas las fechas están en UTC, verificadas contra UTC-5 de Colombia.
const at = (iso) => new Date(iso)
const phases = [
  ['2026-11-30T13:00:00Z', 'off'],
  ['2026-12-01T11:59:59Z', 'off'],
  ['2026-12-01T12:00:00Z', 'christmas-countdown'],    // 07:00 Colombia
  ['2026-12-24T19:00:00Z', 'christmas-countdown'],
  ['2026-12-25T04:59:59Z', 'christmas-countdown'],
  ['2026-12-25T05:00:00Z', 'christmas-greeting'],
  ['2026-12-28T19:00:00Z', 'christmas-greeting'],     // 28: Feliz Navidad
  ['2026-12-29T04:59:59Z', 'christmas-greeting'],
  ['2026-12-29T05:00:00Z', 'newyear-countdown'],      // 29: Año Nuevo
  ['2027-01-01T04:59:59Z', 'newyear-countdown'],
  ['2027-01-01T05:00:00Z', 'newyear-greeting'],
  ['2027-01-03T21:00:00Z', 'newyear-greeting'],
  ['2027-01-04T04:59:59Z', 'newyear-greeting'],
  ['2027-01-04T05:00:00Z', 'newyear-only'],           // 4: sólo aviso
  ['2027-01-05T04:59:59Z', 'newyear-only'],
  ['2027-01-05T05:00:00Z', 'off'],                    // 5: normal
  ['2027-01-06T12:00:00Z', 'off'],
]
for (const [iso, expected] of phases) {
  const now = at(iso)
  assert.equal(getHolidayPhase(now), expected, iso + ': stage')
  assert.equal(isChristmasSeason(now), ['christmas-countdown','christmas-greeting','newyear-countdown','newyear-greeting'].includes(expected), iso + ': decorations')
  assert.equal(isNewYearNoticeOnly(now), expected === 'newyear-only', iso + ': greeting only')
}

// Compatibilidad con contador histórico hasta Navidad.
const nov30 = at('2026-11-30T13:00:00Z')
const eve = at('2026-12-25T04:59:59Z')
const christmas = at('2026-12-25T05:00:00Z')
assert.deepEqual(
  (({ days, hours, minutes, seconds }) => ({ days, hours, minutes, seconds }))(getChristmasCountdown(nov30)),
  { days: 24, hours: 16, minutes: 0, seconds: 0 },
)
assert.equal(getChristmasCountdown(eve).seconds, 1)
assert.equal(getChristmasCountdown(eve).arrived, false)
assert.equal(getChristmasCountdown(christmas).arrived, true)
assert.equal(getChristmasCountdown(christmas).days, 0)

// Desde el 25 al 28: felicitación de Navidad; el 29 comienza el contador 2027.
const christmasGreeting = getHolidayCountdown(at('2026-12-28T15:00:00Z'))
assert.equal(christmasGreeting.kind, 'christmas')
assert.equal(christmasGreeting.arrived, true)
const newYearStart = getHolidayCountdown(at('2026-12-29T05:00:00Z'))
assert.equal(newYearStart.kind, 'newyear')
assert.deepEqual([newYearStart.days,newYearStart.hours,newYearStart.minutes,newYearStart.seconds],[3,0,0,0])
assert.equal(newYearStart.targetLabel, '1 de enero de 2027')
assert.equal(getHolidayCountdown(at('2027-01-01T05:00:00Z')).arrived, true)

// La transición ocurre en el reloj real, sin necesitar recargar ni cambiar zona del navegador.
const delay = getNextHolidayCheckDelay(at('2026-12-01T11:59:59Z'))
assert.ok(delay >= 1000 && delay <= 1050, 'Refresh schedules 07:00 COT within one second')
assert.equal(getNextHolidayCheckDelay(at('2026-12-01T12:00:00Z')), 60000)
console.log('AULA EI: calendario Navidad/Año Nuevo 2026-2027 y cambio 07:00 Colombia OK.')
