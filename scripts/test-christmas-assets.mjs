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
  ['Papa_Noel/pap¶»§q«^