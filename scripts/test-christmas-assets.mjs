import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { CHRISTMAS_HATS, christmasHatPath, christmasHatStorageKey, normalizeChristmasHat, readChristmasHat, saveChristmasHat } from '../player/src/christmas/christmas-hats.js'
import { isChristmasSeason } from '../player/src/christmas/christmas-date.js'

const assets = [
  ['Decoracion/adorno-esquina-navidad.webp','d1f2a6e87f4ddb55367b3a8877a7644e739a6f465bdbd49c68d22cbe0c72ac14'],
  ['Decoracion/arbol-navidad.webp','965c57d27d67552c709ce431dee07d81b60dc650b9ab0307bc59db9b31c80e5c'],
  ['Decoracion/guirnalda-navidad.webp','50bf52a4b1dc849f32f777452786a390e29de6d4e472f33517f85fa64087be34'],
  ['Decoracion/regalos-navidenos.webp','60b006528253abd6efc280330a8083ae0a07582c5a3e4b3f299aa0e6a5c0ccf1'],
  ['Gorros/gorro-01-santa-azul-oro.webp','efe00d263f0164fdb0a44be581e7b9a9b0232cebc263147a294aeff2de0d6c4b'],
  ['Gorros/gorro-02-invernal-copo.webp','8adedfc1cb996d8dab6d4fb58b19f9b6da9a36e9ebaf457142d8e0d54f06f28a'],
  ['Gorros/gorro-03-elfo-verde-azul.webp','5df33441b146383c5ac0268c22795b02187696ee81db0a8e663b9e86e0cebbc1'],
  ['Gorros/gorro-04-copa-azul-oro.webp','5c0f1a589f7c9d452a0a0951a76fb2083e97ed6a82450d7c0a5331d18f085d0a'],
  ['Gorros/gorro-05-santa-azul-premium.webp','2b92ef3d8ffad1fa9ddc6c6e21e7ff1edabcaca08d708bed2f378285daf2ff0e'],
  ['Papa_Noel/papa-noel-reposo.png','d009c2975745786f5065c03ae6f2f5e10c4d0287c2e6990138a4fef2387a1b63'],
  ['Papa_Noel/papa-noel.gif','ac7141a00752126d0ab6aee0870afb47edcb33a2387e77116dc7a3c9d35dd58a'],
]

for (const [path, checksum] of assets) {
  const bytes = readFileSync(new URL('../public/christmas/2026/' + path, import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum, 'Asset original modificado: ' + path)
}

assert.equal(CHRISTMAS_HATS.length, 5)
assert.equal(CHRISTMAS_HATS.every(({ id }) => christmasHatPath(id)?.startsWith('christmas/2026/Gorros/')), true)
assert.equal(normalizeChristmasHat('gorro-inventado'), '')
assert.equal(normalizeChristmasHat(CHRISTMAS_HATS[0].id), CHRISTMAS_HATS[0].id)

const store = new Map()
const storage = {
  getItem: (key) => store.get(key) || null,
  setItem: (key, value) => store.set(key, value),
  removeItem: (key) => store.delete(key),
}
const active = new Date('2026-12-05T17:00:00Z')
const stillDecorated = new Date('2027-01-02T17:00:00Z')
const inactive = new Date('2027-01-04T17:00:00Z')
const userId = 'test-persona'
assert.equal(isChristmasSeason(active), true)
assert.equal(readChristmasHat(userId, storage, active), '')
saveChristmasHat(userId, CHRISTMAS_HATS[2].id, storage)
assert.equal(store.get(christmasHatStorageKey(userId)), CHRISTMAS_HATS[2].id)
assert.equal(readChristmasHat(userId, storage, active), CHRISTMAS_HATS[2].id)
assert.equal(readChristmasHat(userId, storage, stillDecorated), CHRISTMAS_HATS[2].id, 'Christmas hats continue January 1–3')
assert.equal(readChristmasHat(userId, storage, inactive), '', 'Los gorros deben desaparecer fuera de temporada')
saveChristmasHat(userId, '', storage)
assert.equal(readChristmasHat(userId, storage, active), '', 'Sin gorro debe quitar la preferencia')
assert.equal(store.has(christmasHatStorageKey(userId)), false)

const gif = readFileSync(new URL('../public/christmas/2026/Papa_Noel/papa-noel.gif', import.meta.url))
assert.equal(gif.subarray(0,6).toString(), 'GIF89a')
assert.equal(gif.readUInt16LE(6), 396)
assert.equal(gif.readUInt16LE(8), 396)
assert.equal(gif.toString('hex').match(/21f904/g)?.length, 10, 'El GIF aprobado debe conservar 10 fotogramas')
const png = readFileSync(new URL('../public/christmas/2026/Papa_Noel/papa-noel-reposo.png', import.meta.url))
assert.equal(png.subarray(1,4).toString(), 'PNG')
assert.equal(png.readUInt32BE(16), 396)
assert.equal(png.readUInt32BE(20), 396)

const dock = readFileSync(new URL('../player/src/avatar/FloatingAvatarCompanion.jsx', import.meta.url), 'utf8')
assert.match(dock, /prefers-reduced-motion: reduce/)
assert.match(dock, /Papa_Noel\/papa-noel.gif/)
assert.match(dock, /Papa_Noel\/papa-noel-reposo.png/)
assert.match(dock, /COMPANION_ROUTES/)
const atmosphere = readFileSync(new URL('../player/src/christmas/ChristmasAtmosphere.jsx', import.meta.url), 'utf8')
const artworkCss = readFileSync(new URL('../player/src/christmas/christmas.css', import.meta.url), 'utf8')
assert.match(artworkCss, /pointer-events:none/)
assert.match(atmosphere, /SNOW_ROUTES/)
assert.doesNotMatch(atmosphere, /'course'/)
assert.doesNotMatch(atmosphere, /'studio'/)
assert.match(atmosphere, /visibilityState/)
assert.match(atmosphere, /saveData/)
console.log('Aula EI: 11 assets originales, GIF 10 fotogramas, 5 gorros, temporada y reducción de movimiento OK.')
