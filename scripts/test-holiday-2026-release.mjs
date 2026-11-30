import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { isChristmasSeason } from '../player/src/christmas/christmas-date.js'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const holiday = read('player/src/christmas/christmas.css')
const shell = read('player/src/LearnerShell.jsx')
const app = read('src/App.jsx')
const learner = read('player/src/LearnerApp.jsx')
const burn = read('player/src/christmas/ChristmasBurnPage.jsx')
const auth = read('src/auth.css')
const profile = read('player/src/styles/sidebar-profile.css')
const lights = read('player/src/christmas/ChristmasLights.jsx')
const intro = read('src/main.jsx')

assert.equal(isChristmasSeason(new Date('2027-01-01T04:59:59Z')), true)
assert.equal(isChristmasSeason(new Date('2027-01-01T05:00:00Z')), false)
assert.equal(isChristmasSeason(new Date('2027-01-02T05:00:00Z')), false)
assert.equal(isChristmasSeason(new Date('2026-11-30T13:00:00Z')), true)
for(const path of [
  'christmas-assets.css','christmas-refinement.css','christmas-v3.css',
  'christmas-final.css','christmas-calendar-release.css','christmas-finale.css','christmas-hats.css',
]) {
  assert.equal(existsSync(new URL('../player/src/christmas/' + path, import.meta.url)), false, path + ' must be removed')
  assert.doesNotMatch(shell, new RegExp(path.replace('.', '\\.')), 'No dead stylesheet imports')
}
assert.equal((shell.match(/import '\.\/christmas\/christmas\.css'/g) || []).length, 1)
¶»§q«^