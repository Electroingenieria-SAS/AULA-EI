import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advanceSnowflake, createSnowBurst, createSnowflake, snowBudget } from '../player/src/christmas/snow-motion.js'
import { isChristmasSeason } from '../player/src/christmas/christmas-date.js'

assert.equal(snowBudget({ width: 1440 }), 49, 'Escritorio: nieve notable')
assert.equal(snowBudget({ width: 1024 }), 35, 'Tablet: menos partÃ­culas')
assert.equal(snowBudget({ width: 390 }), 13, 'MÃ³vil: animaciÃ³n ligera')
assert.ok(snowBudget({ width: 1440, deviceMemory: 2 }) <= 17, 'Dispositivo limitado: reducir partÃ­culas')
assert.equal(snowBudget({ width: 1440, reducedMotion: true }), 0)
assert.equal(snowBudget({ width: 1440, saveData: true }), 0)

const flake = createSnowflake(7, 1440, 900)
assert.ok(flake.size > 0 && flake.speed > 0 && flake.opacity <= 1)
const savedY = flake.y
advanceSnowflake(flake, .033, 100, 1440, 900, { inside: false })
assert.ok(flake.y > savedY, 'Los copos deben caer continuamente')

const near = { ...flake, x: 500, y: 500, vx: 0, vy: 0, wind: 0, phase: 0 }
advanceSnowflake(near, .05, 1200, 1440, 900, {
  inside: true, x: 475, y: 500, vx: 70, vy: 20, strength: 1.4,
})
assert.ok(near.vx > 0, 'El cursor debe repeler copos cercanos')
assert.notEqual(near.vy, 0, 'El cursor en movimiento debe producir remolino')

const distant = { ...flake, x: 500, y: 500, vx: 0, vy: 0, wind: 0, phase: 0 }
advanceSnowflake(distant, .05, 1200, 1440, 900, {
  inside: true, x: 100, y: 100, vx: 70¶»§q«^