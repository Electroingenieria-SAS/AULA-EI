import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const get = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const lights = get('public/christmas/2026/lights-header.svg')
const botanical = get('public/christmas/2026/corner-botanical.svg')
const snowflake = get('public/christmas/2026/snowflake.svg')
const tree = get('public/christmas/2026/tree-editorial.svg')
const css = get('player/src/christmas/christmas-refinement.css')
const shell = get('player/src/LearnerShell.jsx')

for (const [name, art] of Object.entries({ lights, botanical, snowflake, tree })) {
  assert.match(art, /<svg[\s>]/, name + ': SVG válido')
  assert.match(art, /viewBox=/, name + ': viewBox responsive')
  assert.ok(Buffer.byteLength(art, 'utf8') < 35_000, name + ': asset ligero')
}
assert.ok((lights.match(/class="bulb"/g) || []).length >= 24, 'Luces individuales en toda la cabecera')
assert.match(lights, /@keyframes shine/, 'Parpadeo alterno')
assert.match(lights, /prefers-reduced-motion/, 'Sin animación si el usuario la reduce')
assert.match(shell, /christmas\/2026\/lights-header\.svg/, 'La cabecera usa las luces aprobadas')
assert.match(shell, /christmas-refinement\.css/, 'Se carga la capa estética adicional')
assert.match(css, /aula-xmas-festoon-lights/, 'Tira ligera de bombillas')
assert.match(css, /home-original-hero/, 'Inicio con tratamiento navideño')
assert.match(css, /catalog-original-hero/, 'Catálogo con tratamiento navideño')
assert.match(css, /training-plan-hero/, 'Plan de formación con tratamiento navideño')
assert.match(css, /intelligence-hero/, 'Entrenador con tratamiento navideño')
assert.match(css, /games-original-hero/, 'Juegos con tratamiento navideño')
assert.match(css, /pointer-events: none !important/, 'Decoración no bloquea controles')
assert.match(css, /@media\(max-width:680px\)/, 'Diseño responsive')
assert.match(css, /@media\(prefers-reduced-motion:reduce\)/, 'Accesibilidad de movimiento')
console.log('AULA EI: estética Navidad 2026: assets SVG, luces, módulos, accesibilidad y tamaño OK.')
