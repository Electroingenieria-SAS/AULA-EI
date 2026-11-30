import React, { useEffect, useState } from 'react'
import { Check, CircleOff } from 'lucide-react'
import { assetUrl } from '../navigation.js'
import { CHRISTMAS_HATS, CHRISTMAS_HAT_EVENT, christmasHatStorageKey, christmasHatPath, readChristmasHat, saveChristmasHat } from './christmas-hats.js'
import { isChristmasSeason } from './christmas-date.js'

export function useChristmasHat(userId) {
  const [selectedHat, setSelectedHat] = useState(() => readChristmasHat(userId))
  useEffect(() => {
    const sync = () => setSelectedHat(readChristmasHat(userId))
    sync()
    const onPreference = (event) => {
      if (!event.detail?.userId || event.detail.userId === userId) sync()
    }
    const onStorage = (event) => {
      if (event.key === christmasHatStorageKey(userId) || event.key === null) sync()
    }
    window.addEventListener(CHRISTMAS_HAT_EVENT, onPreference)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(CHRISTMAS_HAT_EVENT, onPreference)
      window.removeEventListener('storage', onStorage)
    }
  }, [userId])

  const chooseHat = (hatId) => {
    const next = saveChristmasHat(userId, hatId)
    setSelectedHat(next)
    window.dispatchEvent(new CustomEvent(CHRISTMAS_HAT_EVENT, { detail: { userId, hatId: next } }))
  }
  return [selectedHat, chooseHat]
}

export function ChristmasHatOverlay({ hatId, variant = 'initial', className = '' }) {
  const path = christmasHatPath(hatId)
  const source = path ? assetUrl(path) : null
  if (!source || !isChristmasSeason()) return null
  return <span className={'aula-xmas-hat-overlay is-' + variant + (className ? ' ' + className : '')} aria-hidden="true">
    <img src={source} alt="" loading="lazy" decoding="async" />
  </span>
}

export function ChristmasHatPicker({ selectedHat, onChange, userInitials = 'EI' }) {
  if (!isChristmasSeason()) return null
  return <section className="aula-xmas-hat-picker" aria-labelledby="aula-xmas-hat-picker-title">
    <div className="aula-xmas-hat-picker-heading">
      <span className="aula-xmas-hat-tag">EDICIÓN DE TEMPORADA</span>
      <h3 id="aula-xmas-hat-picker-title">Elige tu gorro navideño</h3>
      <p>El accesorio se coloca encima de tu personaje o de las iniciales grandes de tu perfil. No cambia tu avatar, su vestuario ni tus permisos.</p>
    </div>
    <div className="aula-xmas-hat-options" role="group" aria-label="Seleccionar gorro navideño">
      <button type="button" className={'aula-xmas-hat-option is-none' + (!selectedHat ? ' selected' : '')}
        aria-pressed={!selectedHat} onClick={() => onChange('')}>
        <span className="aula-xmas-hat-option-art"><CircleOff size={26} aria-hidden="true"/></span>
        <span>Sin gorro</span>
        {!selectedHat && <Check className="aula-xmas-hat-selected-icon" size={14} aria-hidden="true"/>}
      </button>
      {CHRISTMAS_HATS.map((hat) => <button type="button" key={hat.id}
        className={'aula-xmas-hat-option' + (selectedHat === hat.id ? ' selected' : '')}
        aria-pressed={selectedHat === hat.id} onClick={() => onChange(hat.id)}>
        <span className="aula-xmas-hat-option-art"><img src={assetUrl(christmasHatPath(hat.id))} alt="" width={60} height={60} loading="lazy" decoding="async" /></span>
        <span>{hat.name}</span>
        {selectedHat === hat.id && <Check className="aula-xmas-hat-selected-icon" size={14} aria-hidden="true"/>}
      </button>)}
    </div>
    <div className="aula-xmas-hat-initial-sample" aria-label={'Así se verá el gorro sobre las iniciales ' + userInitials}>
      <span className="aula-xmas-hat-initial-circle">
        <strong>{String(userInitials).slice(0, 2).toUpperCase()}</strong>
        <ChristmasHatOverlay hatId={selectedHat} variant="initial"/>
      </span>
      <span>También se adapta a tus iniciales grandes, cuando no tengas un personaje asignado.</span>
    </div>
  </section>
}
