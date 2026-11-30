import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from './christmas-date.js'

const MESSAGES = Object.freeze([
  '¡Hola! Soy Papá Noel y me encanta encontrar personas que siguen aprendiendo.',
  '¡Jo, jo, jo! Cada logro de este año merece celebrarse.',
  'Un pequeño saludo desde el Polo Norte. ¡Que nunca falten las ganas de aprender!',
  '¡Sorpresa! En AULA EI, aprender también es un regalo.',
])

/**
 * Voluntary seasonal surprise. This never opens automatically, consumes no data,
 * and does not change the existing floating companion, user avatar or courses.
 */
export default function ChristmasSurprise({ variant = 'banner' }) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (!open) return undefined
    const dismiss = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', dismiss)
    return () => document.removeEventListener('keydown', dismiss)
  }, [open])
  if (!isChristmasSeason()) return null

  function reveal() {
    setIndex((current) => (current + 1) % MESSAGES.length)
    setOpen((current) => !current)
  }
  return <div className={'aula-xmas-surprise aula-xmas-surprise--' + variant}>
    <button className="aula-xmas-surprise__trigger" type="button"
      onClick={reveal} aria-expanded={open} aria-label={open ? 'Ocultar sorpresa navideña' : 'Descubrir un saludo de Papá Noel'}
      title="Descubre un saludo navideño">
      <img src={assetUrl('christmas/2026/pine-surprise.svg')} width={108} height={86}
        decoding="async" alt="" aria-hidden="true" />
      <span>{variant === 'sidebar' ? 'Un saludo especial' : '¡Tócame!'}</span>
    </button>
    {open && <div className="aula-xmas-surprise__bubble" role="status">
      <button type="button" className="aula-xmas-surprise__close" onClick={() => setOpen(false)}
        aria-label="Cerrar saludo"><X size={15} aria-hidden="true"/></button>
      <picture className="aula-xmas-surprise__santa">
        <source media="(prefers-reduced-motion: reduce)" srcSet={assetUrl('christmas/2026/Papa_Noel/papa-noel-reposo.png')}/>
        <img src={assetUrl('christmas/2026/Papa_Noel/papa-noel.gif')} alt="Papá Noel saludando"
          width={396} height={396} decoding="async" loading="lazy"/>
      </picture>
      <div><strong>¡Jo, jo, jo! 🎅</strong><p>{MESSAGES[index]}</p></div>
    </div>}
  </div>
}
