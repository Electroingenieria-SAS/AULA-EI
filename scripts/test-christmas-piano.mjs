import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { CHRISTMAS_PIANO_SONGS, NOTE_BY_ID, NOTE_BY_SHORTCUT, PIANO_NOTES } from '../player/src/christmas/christmas-piano-music.js'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const home = read('player/src/HomePage.jsx')
const piano = read('player/src/christmas/ChristmasPiano.jsx')
const synth = read('player/src/christmas/christmas-piano-sound.js')
const css = read('player/src/christmas/christmas-piano.css')

assert.equal(PIANO_NOTES.length, 24, 'The piano must have 24 semitones')
assert.equal(PIANO_NOTES.filter(note => !note.black).length, 14, '14 white keys')
assert.equal(PIANO_NOTES.filter(note => note.black).length, 10, '10 black keys')
assert.equal(new Set(PIANO_NOTES.map(note => note.shortcutCode)).size, 24, 'Unique computer shortcuts')
assert.equal(Object.keys(NOTE_BY_SHORTCUT).length, 24)
assert.equal(CHRISTMAS_PIANO_SONGS.length, 3)
assert.equal(new Set(CHRISTMAS_PIANO_SONGS.map(song => song.id)).size, 3)
for (const song of CHRISTMAS_PIANO_SONGS) {
  assert.ok(song.melody.length >= 14, song.name + ' needs a playable melody')
  assert.ok(song.melody.every(step => NOTE_BY_ID[step.id]), song.name + ' notes must exist on the keyboard')
}
assert.match(home, /isChristmasSeason\(\) && <section className="aula-piano-invite"/, 'Entry point is seasonal, not shown in courses')
assert.match(home, /React\.lazy\(\(\) => import\('\.\/christmas\/ChristmasPiano\.jsx'\)\)/, 'Heavy instrument loads on demand')
assert.match(piano, /onPointerDown/, 'Piano responds to physical touch')
assert.match(piano, /onPointerCancel/, 'Piano releases cancelled touches')
assert.match(piano, /NOTE_BY_SHORTCUT\[event\.code\]/, 'Computer keyboard shortcuts')
assert.match(piano, /document\.visibilityState === 'hidden'/, 'No hidden-tab playback')
assert.match(piano, /synthRef\.current\?\.dispose\(\)/, 'Synthesis shuts down at close')
assert.match(piano, /event\.key === 'Escape'/, 'Dialog keyboard close')
assert.match(piano, /index === 0\) play\(\)/, 'Audio starts inside a user gesture')
assert.match(synth, /window\.AudioContext \|\| window\.webkitAudioContext/, 'Web Audio fallback')
assert.match(synth, /if \(voices\.size >= 12\)/, 'Polyphony cap')
assert.doesNotMatch(synth, /fetch\(|XMLHttpRequest|localStorage/, 'No external traffic or data storage')
assert.match(css, /\.aula-piano-key\.is-black/, 'Black keys are styled')
assert.match(css, /@media\(max-width:580px\)/, 'Mobile styling')
assert.match(css, /prefers-reduced-motion:reduce/, 'Reduced motion')
assert.equal(existsSync(new URL('../public/christmas/2026/Papa_Noel/ho-ho-ho.mp3', import.meta.url)), true, 'Existing Santa audio remains unchanged')
console.log('Aula EI: piano de Navidad · 24 teclas, 3 canciones, audio opcional, móvil, teclado y cierre accesible OK')