import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, CalendarDays, Gift, Snowflake, Sparkles, X } from 'lucide-react'
import { getChristmasCountdown } from './christmas-date.js'
import { assetUrl } from '../navigation.js'
import { BannerSnow } from './ChristmasAtmosphere.jsx'
import { SeasonalInitial } from './SeasonalTitle.jsx'
import ChristmasBurnPage from './ChristmasBurnPage.jsx'

function useCountdown({ pauseWhenDialog = false } = {}) {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown())

  useEffect(() => {
    const refresh = () => setCountdown(getChristmasCountdown())
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && (!pauseWhenDialog || !document.querySelector('.aula-xmas-overlay'))) refresh()
    }, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [pauseWhenDialog])

  return countdown
}

// Reutilizamos el Ã¡rbol exacto aprobado; nunca se genera un sustituto.
function HolidayArtwork({ compact = false }) {
  return <img className={'aula-xmas-artwork' + (compact ? ' is-compact' : '')}
    src={assetUrl('christmas/2026/Decoracion/arbol-navidad.webp')}
    alt="" aria-hidden="true" width={640} height={640}
    loading={compact ? 'lazy' : 'eager'} decodin¶»§q«^