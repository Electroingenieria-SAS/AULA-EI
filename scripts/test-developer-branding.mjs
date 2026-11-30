import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (value) => readFile(path.join(root, value), 'utf8')
const [app, auth, splash, card, shell, routes, privacy, splashCss, cardCss, privacyCss, vite, visualShell, signatureCss] = await Promise.all([
  read('src/App.jsx'), read('src/auth/AuthScreens.jsx'),
  read('src/branding/EntrySplash.jsx'), read('player/src/DeveloperCreditsPage.jsx'),
  read('player/src/LearnerShell.jsx'), read('player/src/LearnerApp.jsx'),
  read('player/src/PrivacyCenter.jsx'),read('src/branding/developer-branding.css'),
  read('player/src/styles/developer-credits.css'),read('player/src/styles/privacy-developer-entry.css'),read('vite.config.js'),read('src/AuthVisualShell.jsx'),read('src/branding/developer-signature.css')
])
for(const [file,min] of [
  ['brand/developer/juan-perez-primary-blue.webp',5000],
  ['brand/developer/juan-perez-secondary-blue.webp',5000],
]) {
  const info = await stat(path.join(root,file))
  assert.ok(info.size >= min && info.size < 30000, file + ' must be an actual optimized image')
  const bytes = await readFile(path.join(root,file))
  assert.equal(bytes.toString('ascii',0,4), 'RIFF', 'WebP RIFF header required')
  assert.equal(bytes.toString('ascii',8,12),'WEBP','Valid WebP image required')
}
assert.match(vite, /cp\('brand', 'dist\/¶»§q«^