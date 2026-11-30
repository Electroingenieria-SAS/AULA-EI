import assert from 'node:assert/strict'
import { getChristmasCountdown, isChristmasSeason } from '../player/src/christmas/christmas-date.js'

const nov29 = new Date('2026-11-29T13:00:00Z')
const nov30 = new Date('2026-11-30T13:00:00Z')
const eve = new Date('2026-12-25T04:59:59Z')
const christmas = new Date('2026-12-25T05:00:00Z')
const dec26 = new Date('2026-12-26T16:00:00Z')
const dec27 = new Date('2026-12-27T05:00:00Z')
const dec31 = new Date('2027-01-01T04:59:59Z')
const jan1 = new Date('2027-01-01T05:00:00Z')
const jan2 = new Date('2027-01-02T05:00:00Z')

assert.equal(isChristmasSeason(nov29), false)
assert.equal(isChristmasSeason(nov30), true)
assert.equal(isChristmasSeason(dec26), true)
assert.equal(isChristmasSeason(dec27), true)
assert.equal(isChristmasSeason(dec31), true)
assert.equal(isChristmasSeason(jan1), false)
assert.equal(isChristmasSeason(jan2), false)
assert.deepEqual(
  (({ days, hours, minutes, seconds }) => ({ days, hours, minutes, seconds }))(getChristmasCountdown(nov30)),
  { days: 24, hours: 16, minutes: 0, seconds: 0 },
)
assert.equal(getChristmasCountdown(eve).seconds, 1)
assert.equal(getChristmasCountdown(eve).arrived, false)
assert.equal(getChristmasCountdown(christmas).arrived, true)
assert.equal(getChristmasCountdown(christmas).days, 0)
console.log('Aula EI: temporizador navideño y calendario Colombia OK.')
