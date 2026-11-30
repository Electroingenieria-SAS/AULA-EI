import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from './christmas-date.js'

export const CHRISTMAS_HATS = Object.freeze([
  { id: 'santa-azul-oro', name: 'Santa azul y oro', file: 'gorro-01-santa-azul-oro.webp' },
  { id: 'invernal-copo', name: 'Invierno y copos', file: 'gorro-02-invernal-copo.webp' },
  { id: 'elfo-verde-azul', name: 'Duende verde y azul', file: 'gorro-03-elfo-verde-azul.webp' },
  { id: 'copa-azul-oro', name: 'Sombrero de gala', file: 'gorro-04-copa-azul-oro.webp' },
  { id: 'santa-azul-premium', name: 'Santa azul premium', file: 'gorro-05-santa-azul-premium.webp' },
])

const VALID_HATS = new Set(CHRISTMAS_HATS.map((hat) => hat.id))
export const CHRISTMAS_HAT_EVENT = 'aula-ei-christmas-hat-changed'

export function normalizeChristmasHat(value) {
  return VALID_HATS.has(String(value || '')) ? String(value) : ''
}

export function christmasHatStorageKey(userId) {
  return 'aula-ei-navidad-hat:' + String(userId || 'anonymous')
}

export function christmasHatUrl(id) {
  const hat = CHRISTMAS_HATS.find((item) => item.id === id)
  return hat ? assetUrl('christmas/2026/Gorros/' + hat.file) : null
}

export function readChristmasHat(userId, storage = typeof localStorage === 'undefined' ? null : localStorage, now = new Date()) {
  if (!userId || !isChristmasSeason(now)) return ''
  try { return normalizeChristmasHat(storage?.getItem(christmasHatStorageKey(userId))) } catch { return '' }
}

export function saveChristmasHat(userId, hatId, storage = typeof localStorage === 'undefined' ? null : localStorage) {
  if (!userId) return ''
  const value = normalizeChristmasHat(hatId)
  try {
    if (value) storage?.setItem(christmasHatStorageKey(userId), value)
    else storage?.removeItem(christmasHatStorageKey(userId))
  } catch {}
  return value
}
