import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const get = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const shell = get('player/src/LearnerShell.jsx')
const avatar = get('player/src/avatar/AvatarStudio.jsx')
const lights = get('player/src/christmas/ChristmasLights.jsx')
const title = get('player/src/christmas/SeasonalTitle.jsx')
const seasonalCss = get('player/src/christmas/christmas.css')
const permanentHeaderCss = get('player/src/styles/header-premium.css')
const xmasBanner = get('player/src/christmas/ChristmasExperience.jsx')
const snow = get('player/src/christmas/ChristmasAtmosphere.jsx')
const pages = ['HomePage','CatalogPage','DevelopmentPage','TrainingPlanPage','IntelligencePage','GamesPage']

for (const file of ['mini-hat.svg','mini-pine.svg','mini-reindeer.svg']) {
  const svg = get('public/christmas/2026/' + file)
  assert.match(svg, /<svg[\s>]/, file + ': SVG root')
  assert.match(svg, /viewBox=/, file + ': responsive viewBox')
  assert.ok(Buffer.byteLength(svg) < 5000, file + ': lightweight')
}
assert.match(lights, /count = mobile \? 11 : 28/, 'Two responsive light densities')
assert.match(lights, /--bulb-color/, 'Separate bulb glows')
assert.match(lights, /mini-pine\.svg/, 'Small pine detail')
assert.match(seasonalCss, /@keyframes eiChristmasLightTwinkle/, 'Actual CSS-animated lights')
assert.match(seasonalCss, /animation-delay:var\(--bulb-delay\)/, 'Individual alternating glows')
assert.match(seasonalC¶»§q«^