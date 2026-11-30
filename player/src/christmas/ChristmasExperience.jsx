import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, CalendarDays, Gift, Snowflake, Sparkles, X } from 'lucide-react'
import { getHolidayCountdown } from './christmas-date.js'
import { assetUrl } from '../navigation.js'
import { BannerSnow } from './ChristmasAtmosphere.jsx'
import { SeasonalInitial } from './SeasonalTitle.jsx'
import ChristmasBurnPage from './ChristmasBurnPage.jsx'

function useCountdown({ pauseWhenDialog = false } = {}) {
  const [countdown, setCountdown] = useState(() => getHolidayCountdown())

  useEffect(() => {
    const refresh = () => setCountdown(getHolidayCountdown())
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

// Reutilizamos el árbol exacto aprobado; nunca se genera un sustituto.
function HolidayArtwork({ compact = false }) {
  return <img className={'aula-xmas-artwork' + (compact ? ' is-compact' : '')}
    src={assetUrl('christmas/2026/Decoracion/arbol-navidad.webp')}
    alt="" aria-hidden="true" width={640} height={640}
    loading={compact ? 'lazy' : 'eager'} decoding="async" />
}

// Cuenta regresiva con la combustión de hoja inspirada en el banner de
// Calidosos Team: solamente se quema el folio anterior, revelando el actual.
function PaperCalendarUnit({ unit }) {
  const printed = String(unit.value).padStart(2, '0')
  const lastValueRef = useRef(printed)
  const serialRef = useRef(0)
  const [burning, setBurning] = useState(null)

  useLayoutEffect(() => {
    if (lastValueRef.current === printed) return
    const previous = lastValueRef.current
    lastValueRef.current = printed

    if (document.visibilityState === 'hidden' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      setBurning(null)
      return
    }
    serialRef.current += 1
    setBurning({ previous, serial: serialRef.current })
  }, [printed])

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') setBurning(null)
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  return <div className={'aula-xmas-timer-unit aula-xmas-paper-page is-' + unit.tone}
    aria-label={printed + ' ' + unit.spokenLabel}>
    <span className="aula-xmas-paper-thickness" aria-hidden="true"/>
    <span className="aula-xmas-paper-binding" aria-hidden="true"><i/><i/></span>
    <span className="aula-xmas-paper-perforation" aria-hidden="true"/>
    <span className="aula-xmas-paper-number"><strong>{printed}</strong></span>
    <span className="aula-xmas-paper-caption">{unit.label}</span>
    <span className="aula-xmas-paper-corner" aria-hidden="true"/>
    {burning !== null && <ChristmasBurnPage key={burning.serial}
      previous={burning.previous} label={unit.label} tone={unit.tone}
      onFinish={() => setBurning((active) => active?.serial === burning.serial ? null : active)} />}
  </div>
}

function CountdownTiles({ countdown, compact = false }) {
  if (countdown.arrived) {
    return <p className="aula-xmas-arrived">{countdown.kind === 'newyear'
      ? '¡Feliz Año Nuevo 2027! Sigamos creciendo juntos.'
      : '¡Feliz Navidad! Sigamos creciendo juntos.'}</p>
  }

  const units = [
    { label: 'DÍAS', spokenLabel: 'días', value: countdown.days, tone: 'red' },
    { label: 'HORAS', spokenLabel: 'horas', value: countdown.hours, tone: 'green' },
    { label: 'MIN', spokenLabel: 'minutos', value: countdown.minutes, tone: 'blue' },
    { label: 'SEG', spokenLabel: 'segundos', value: countdown.seconds, tone: 'gold' },
  ]

  return <div className={'aula-xmas-timer aula-xmas-paper-calendar' + (compact ? ' is-compact' : '')}
    role="timer" aria-live="off" aria-label={'Cuenta regresiva hasta el ' + countdown.targetLabel + ', hora de Colombia'}>
    {units.map((unit) => <PaperCalendarUnit unit={unit} key={countdown.kind + unit.label}/>)}
  </div>
}

export function ChristmasHomeBanner({ onOpen }) {
  const countdown = useCountdown({ pauseWhenDialog: true })
  return <section className="aula-xmas-home-banner" aria-label="Edición navideña de Aula EI">
    <BannerSnow subtle />
    <div className="aula-xmas-home-copy">
      <div className="aula-xmas-eyebrow"><span className="aula-xmas-season-dot" aria-hidden="true" /> EDICIÓN NAVIDEÑA <span className="aula-xmas-season-year">{countdown.year}</span></div>
      <h2><SeasonalInitial letter="A" ornament="pine"/>prender también es <em>una forma de celebrar.</em></h2>
      <p>{countdown.kind === 'newyear'
        ? 'Recibimos un nuevo año celebrando nuestros aprendizajes y los desafíos que vienen.'
        : 'Cerramos el año reconociendo cada logro y el valor de seguir creciendo juntos.'}</p>
      <div className="aula-xmas-home-bottom">
        <div className="aula-xmas-home-counter">
          <span className="aula-xmas-home-count-label">{countdown.arrived ? 'Es tiempo de celebrar' : countdown.kind === 'newyear' ? 'Para Año Nuevo faltan' : 'Para Navidad faltan'}</span>
          <CountdownTiles countdown={countdown} compact />
        </div>
        <button type="button" onClick={onOpen}>Ver celebración <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="aula-xmas-banner-illustration">
      <img className="aula-xmas-banner-garland" src={assetUrl('christmas/2026/Decoracion/guirnalda-navidad.webp')} alt="" aria-hidden="true" width={1480} height={493} loading="lazy" decoding="async"/>
      <span className="aula-xmas-visual-kicker">{countdown.kind === 'newyear' ? 'AULA EI · AÑO NUEVO' : 'AULA EI · DICIEMBRE'}</span>
      <img className="aula-xmas-banner-presents" src={assetUrl('christmas/2026/Decoracion/regalos-navidenos.webp')}
        alt="" aria-hidden="true" width={640} height={640} loading="lazy" decoding="async" />
      <HolidayArtwork compact />
    </div>
  </section>
}

export function ChristmasPopup({ onClose, onExplore }) {
  const countdown = useCountdown()
  const closeRef = useRef(null)
  const modalRef = useRef(null)

  useEffect(() => {
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
      if (event.key === 'Tab') {
        const controls = Array.from(modalRef.current?.querySelectorAll('button:not(:disabled)') || [])
        if (!controls.length) return
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [onClose])

  return createPortal(
    <div className="aula-xmas-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="aula-xmas-modal" role="dialog" aria-modal="true" ref={modalRef}
        aria-labelledby="aula-xmas-title" aria-describedby="aula-xmas-description">
        <button className="aula-xmas-close" ref={closeRef} type="button" onClick={onClose}
          aria-label="Cerrar celebración"><X size={19} aria-hidden="true"/></button>
        <div className="aula-xmas-modal-copy">
          <div className="aula-xmas-modal-edition"><span aria-hidden="true" className="aula-xmas-edition-symbol">✦</span> AULA EI <span className="aula-xmas-edition-separator" aria-hidden="true" /> {countdown.kind === 'newyear' ? 'EDICIÓN DE AÑO NUEVO' : 'EDICIÓN NAVIDEÑA'} {countdown.year}</div>
          <span className="aula-xmas-modal-accent" aria-hidden="true" />
          <h2 id="aula-xmas-title">{countdown.kind === 'newyear'
            ? (countdown.arrived ? '¡Feliz Año Nuevo 2027!' : <>¡Rumbo al <em>2027!</em></>)
            : (countdown.arrived ? '¡Feliz Navidad!' : <>¡Ya viene <em>Navidad!</em></>)}</h2>
          <div className="aula-xmas-modal-seasonal-line" aria-hidden="true"><Sparkles size={14}/><span>Una temporada de aprendizajes, logros y nuevas oportunidades</span></div>
          <p id="aula-xmas-description">En Electroingeniería celebramos un año de aprendizajes, nuevos retos y logros compartidos. Lo mejor es seguir construyendo juntos.</p>
          <div className="aula-xmas-countdown-label"><CalendarDays size={16} aria-hidden="true" />
            {countdown.arrived ? 'Una ocasión para celebrar juntos' : countdown.kind === 'newyear'
              ? '1 de enero de 2027 · Hora de Colombia'
              : '25 de diciembre · Hora de Colombia'}
          </div>
          <CountdownTiles countdown={countdown} />
          <div className="aula-xmas-modal-actions">
            <button type="button" className="aula-xmas-primary" onClick={onExplore}>Continuar aprendiendo <ArrowRight size={17} aria-hidden="true" /></button>
            <button type="button" className="aula-xmas-secondary" onClick={onClose}>Volver al inicio</button>
          </div>
          <div className="aula-xmas-modal-footnote"><Snowflake size={14} aria-hidden="true" /> Un detalle especial para nuestra comunidad de aprendizaje</div>
        </div>
        <div className="aula-xmas-modal-visual" aria-hidden="true">
          <img className="aula-xmas-modal-foliage" src={assetUrl('christmas/2026/pine-lights-premium.svg')} alt=""
            width={1600} height={69} decoding="async" />
          <span className="aula-xmas-visual-kicker">UNA TEMPORADA PARA CRECER</span>
          <HolidayArtwork />
          <img className="aula-xmas-modal-gifts" src={assetUrl('christmas/2026/Decoracion/regalos-navidenos.webp')} alt="" width={640} height={640} decoding="async" aria-hidden="true"/>
          <div className="aula-xmas-visual-bottom"><Sparkles size={16}/><span>Aprender. Compartir. Celebrar.</span></div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
