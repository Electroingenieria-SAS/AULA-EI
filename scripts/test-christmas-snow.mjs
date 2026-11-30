import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { advanceSnowflake, createSnowBurst, createSnowflake, snowBudget } from '../player/src/christmas/snow-motion.js'
import { isChristmasSeason } from '../player/src/christmas/christmas-date.js'

assert.equal(snowBudget({ width: 1440 }), 64, 'Escritorio: nieve notable')
assert.equal(snowBudget({ width: 1024 }), 46, 'Tablet: menos partículas')
assert.equal(snowBudget({ width: 390 }), 20, 'Móvil: animación ligera')
assert.ok(snowBudget({ width: 1440, deviceMemory: 2 }) <= 18, 'Dispositivo limitado: reducir partículas')
assert.equal(snowBudget({ width: 1440, reducedMotion: true }), 0)
assert.equal(snowBudget({ width: 1440, saveData: true }), 0)

const flake = createSnowflake(7, 1440, 900)
assert.ok(flake.size > 0 && flake.speed > 0 && flake.opacity <= 1)
assert.ok(flake.opacity >= .4, 'Cristales visibles incluso sobre fondos claros')
assert.ok(snowBudget({width:390}) < snowBudget({width:1440}), 'Presupuesto responsive de nieve')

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
  inside: true, x: 100, y: 100, vx: 70, vy: 20, strength: 1.4,
})
assert.equal(distant.vx, 0, 'El cursor no debe arrastrar copos lejanos')

const wrapped = { ...flake, x: 500, y: 905, speed: 50, vx: 0, vy: 0 }
advanceSnowflake(wrapped, .2, 1000, 1440, 900, null)
assert.equal(wrapped.y, -12, 'Los copos deben regresar por arriba sin crecer el DOM')

const sparks = createSnowBurst(500, 400, 2)
assert.equal(sparks.length, 11)
assert.ok(sparks.every(({ x, y, life }) => x === 500 && y === 400 && life > 0))
assert.ok(sparks.some(({ gold }) => gold))

const code = readFileSync(new URL('../player/src/christmas/ChristmasAtmosphere.jsx', import.meta.url), 'utf8')
const clickFx = readFileSync(new URL('../player/src/christmas/ChristmasClickBursts.jsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../player/src/christmas/christmas.css', import.meta.url), 'utf8')
const shell = readFileSync(new URL('../player/src/LearnerShell.jsx', import.meta.url), 'utf8')
assert.match(code, /SNOW_ROUTES/)
assert.match(code, /rgba\(31,82,125,\.69\)/, 'Contorno pizarra visible')
assert.match(code, /rgba\(41,92,135,\.63\)/, 'Centro frío de copos con contraste')

assert.match(code, /pointermove/)
assert.doesNotMatch(code, /addEventListener\('pointerdown'/, 'Background snow no longer owns click explosions')
assert.match(clickFx, /createSnowBurst/, 'Click effects still emit animated snow sparks')
assert.match(clickFx, /createPortal\(/, 'Click canvas escapes nested stacking contexts')
assert.match(clickFx, /document\.body/, 'Top-level portal paints above menus and dialogs')
assert.match(clickFx, /addEventListener\('pointerdown', onPointerDown, \{ capture: true, passive: true \}\)/, 'Capture sees clicks before controls stop propagation')
assert.match(clickFx, /event\.isPrimary === false/, 'Touch and pen taps are supported without duplicate multitouch bursts')
assert.match(clickFx, /cancelAnimationFrame\(frame\)/, 'Overlay releases GPU frames when idle')
assert.doesNotMatch(clickFx, /closest\(|INTERACTIVE_TARGETS|aria-modal/, 'Click bursts are not excluded over controls or modals')
assert.match(code, /requestAnimationFrame/)
assert.match(code, /visibilityState/)
assert.match(code, /saveData/)
assert.match(code, /prefers-reduced-motion/)
assert.match(code, /document\.querySelector\('\[role="dialog"\]\[aria-modal="true"\]'\)/)
assert.doesNotMatch(code, /'course'/)
assert.doesNotMatch(code, /'studio'/)
assert.match(code, /INTERACTIVE_TARGETS/)
assert.match(css, /pointer-events:none!important/)
assert.match(css, /z-index:3/)
assert.match(css, /\.aula-xmas-click-burst-overlay\{[\s\S]*?z-index:2147483000!important;[\s\S]*?pointer-events:none!important;/, 'Foreground burst is above all controls but never intercepts clicks')
assert.match(css, /@media\(prefers-reduced-motion:reduce\)/)
assert.match(shell, /<ChristmasSnowLayer route={activeRoute} suppressed={companionSuppressed}\/>/)
assert.equal(isChristmasSeason(new Date('2026-12-12T12:00:00Z')), true)
assert.equal(isChristmasSeason(new Date('2027-01-12T12:00:00Z')), false)
console.log('Nieve premium: caída, cursor, ráfagas, exclusiones, pausa y responsive OK.')
