import React from 'react'
import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from './christmas-date.js'

// Decorative-only artwork. The first letter remains actual, selectable text,
// preserving headings for screen readers, keyboard users and search.
const ORNAMENTS = Object.freeze({
  hat: 'mini-hat.svg',
  pine: 'mini-pine.svg',
  reindeer: 'mini-reindeer.svg',
})

export function SeasonalInitial({ letter, ornament = 'hat' }) {
  if (!isChristmasSeason()) return letter
  const filename = ORNAMENTS[ornament] || ORNAMENTS.hat
  return <span className={'aula-xmas-title-initial is-' + ornament}>
    {letter}
    <img className="aula-xmas-title-ornament" alt="" aria-hidden="true" decoding="async"
      src={assetUrl('christmas/2026/' + filename)} width={60} height={53} />
  </span>
}

export function SeasonalTitle({ text, ornament = 'hat' }) {
  const value = String(text || '')
  if (!value) return null
  return <><SeasonalInitial letter={value.slice(0,1)} ornament={ornament}/>{value.slice(1)}</>
}
