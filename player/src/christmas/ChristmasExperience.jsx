import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, CalendarDays, Gift, Snowflake, Sparkles, X } from 'lucide-react'
import { getChristmasCountdown } from './christmas-date.js'

function useCountdown() {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown())

  useEffect(() => {
    const refresh = () => setCountdown(getChristmasCountdown())
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return countdown
}

// Ilustración vectorial propia: no descarga imágenes externas ni agrega peso de fotografías.
function HolidayArtwork({ compact = false }) {
  const artId = useId().replaceAll(':', '')
  return <div className={'aula-xmas-artwork' + (compact ? ' is-compact' : '')} aria-hidden="true">
    <svg viewBox="0 0 360 360" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
      <defs>
        <radialGradient id={artId + '-aulaXmasHalo'}>
          <stop stopColor="#DFCCAC" stopOpacity=".20" />
          <stop offset="1" stopColor="#DFCCAC" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={artId + '-aulaXmasFir'} x1="93" y1="114" x2="262" y2="260" gradientUnits="userSpaceOnUse">
          <stop stopColor="#497E68" />
          <stop offset=".45" stopColor="#215447" />
          <stop offset="1" stopColor="#12362F" />
        </linearGradient>
        <linearGradient id={artId + '-aulaXmasGold'} x1="111" y1="110" x2="243" y2="250" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F6E3BC" />
          <stop offset=".54" stopColor="#C7A16B" />
          <stop offset="1" stopColor="#98704C" />
        </linearGradient>
        <radialGradient id={artId + '-aulaXmasOrnament'} cx=".32" cy=".25" r=".9">
          <stop stopColor="#D8B3A1" />
          <stop offset=".45" stopColor="#A46A65" />
          <stop offset="1" stopColor="#6B4147" />
        </radialGradient>
      </defs>
      <circle cx="177" cy="178" r="167" fill={'url(#' + artId + '-aulaXmasHalo)'}/>
      <circle cx="177" cy="178" r="139" stroke="#D0BA93" strokeOpacity=".28" strokeWidth=".85"/>
      <circle cx="177" cy="178" r="115" stroke="#D0BA93" strokeOpacity=".22" strokeWidth=".85" strokeDasharray="2 9"/>
      <path d="M177 36V55M177 301V320M35 178H55M299 178H318" stroke="#D0BA93" strokeOpacity=".45"/>
      <path d="M179 77L147 124H161L122 180H142L97 244H259L214 180H234L195 124H209L179 77Z" fill={'url(#' + artId + '-aulaXmasFir)'} stroke={'url(#' + artId + '-aulaXmasGold)'} strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M178 100L163 124M178 132L150 176M180 164L128 237" stroke="#9CC4A6" strokeOpacity=".27" strokeWidth="2"/>
      <path d="M179 106L197 125M179 140L216 176M179 176L233 234" stroke="#0A2E29" strokeOpacity=".38" strokeWidth="2"/>
      <path d="M135 190C163 204 201 205 224 191M118 223C155 236 203 238 242 220" stroke={'url(#' + artId + '-aulaXmasGold)'} strokeWidth="2" strokeLinecap="round" strokeOpacity=".90"/>
      <path d="M169 245H188V275H169Z" fill="#775C49"/>
      <path d="M171 245V275" stroke="#BE9970" strokeWidth="2"/>
      <path d="M179 65L183 75L194 77L185 84L187 96L179 89L170 96L173 84L164 77L175 75Z" fill={'url(#' + artId + '-aulaXmasGold)'}/>
      <circle cx="159" cy="166" r="6" fill={'url(#' + artId + '-aulaXmasGold)'}/>
      <circle cx="203" cy="170" r="6.5" fill={'url(#' + artId + '-aulaXmasOrnament)'}/>
      <circle cx="142" cy="218" r="7.5" fill={'url(#' + artId + '-aulaXmasOrnament)'}/>
      <circle cx="191" cy="220" r="6.5" fill={'url(#' + artId + '-aulaXmasGold)'}/>
      <circle cx="220" cy="233" r="5.5" fill={'url(#' + artId + '-aulaXmasGold)'}/>
      <circle cx="183" cy="141" r="5" fill={'url(#' + artId + '-aulaXmasGold)'}/>
      <path d="M275 40V81" stroke="#D5BD92" strokeWidth="1.5"/>
      <path d="M268 81H282V87H268Z" stroke="#D5BD92"/>
      <circle cx="275" cy="107" r="20" fill={'url(#' + artId + '-aulaXmasOrnament)'} stroke="#D8BF9D" strokeWidth="1.5"/>
      <path d="M263 96C268 91 276 90 282 92" stroke="#F8E1CE" strokeOpacity=".6" strokeWidth="2" strokeLinecap="round"/>
      <path d="M60 86V112" stroke="#D5BD92" strokeOpacity=".9"/>
      <circle cx="60" cy="127" r="13" fill={'url(#' + artId + '-aulaXmasGold)'} stroke="#E8D8B8" strokeOpacity=".7"/>
      <path d="M50 122C53 117 59 116 63 117" stroke="#fff" strokeOpacity=".5" strokeLinecap="round"/>
      <path d="M84 63L86 70L93 72L86 74L84 81L82 74L75 72L82 70Z" fill="#CBB28D"/>
      <path d="M287 212L289 218L295 220L289 222L287 228L285 222L279 220L285 218Z" fill="#D2B68B" fillOpacity=".82"/>
      <path d="M65 244L67 249L72 251L67 253L65 258L63 253L58 251L63 249Z" fill="#D2B68B"/>
      <path d="M103 274H249" stroke="#E0CDAE" strokeOpacity=".38" strokeWidth="1.5" strokeLinecap="round"/>
      <path d="M113 281H234" stroke="#E0CDAE" strokeOpacity=".16" strokeWidth="1.5" strokeLinecap="round"/>
    </svg>
  </div>
}

function CountdownTiles({ countdown, compact = false }) {
  if (countdown.arrived) {
    return <p className="aula-xmas-arrived">¡Feliz Navidad! Sigamos creciendo juntos.</p>
  }

  const units = [
    { label: 'DÍAS', value: countdown.days },
    { label: 'HORAS', value: countdown.hours },
    { label: 'MIN', value: countdown.minutes },
    { label: 'SEG', value: countdown.seconds },
  ]

  return <div className={'aula-xmas-timer' + (compact ? ' is-compact' : '')}
    role="timer" aria-live="off" aria-label="Cuenta regresiva hasta el 25 de diciembre, hora de Colombia">
    {units.map((unit) => <div className="aula-xmas-timer-unit" key={unit.label}>
      <strong>{String(unit.value).padStart(2, '0')}</strong>
      <span>{unit.label}</span>
    </div>)}
  </div>
}

export function ChristmasHomeBanner({ onOpen }) {
  const countdown = useCountdown()
  return <section className="aula-xmas-home-banner" aria-label="Edición navideña de Aula EI">
    <div className="aula-xmas-home-copy">
      <div className="aula-xmas-eyebrow"><span className="aula-xmas-season-dot" aria-hidden="true" /> EDICIÓN NAVIDEÑA <span className="aula-xmas-season-year">{countdown.year}</span></div>
      <h2>Aprender también es <em>una forma de celebrar.</em></h2>
      <p>Cerramos el año reconociendo cada logro y el valor de seguir creciendo juntos.</p>
      <div className="aula-xmas-home-bottom">
        <div className="aula-xmas-home-counter">
          <span className="aula-xmas-home-count-label">{countdown.arrived ? 'Es tiempo de celebrar' : 'Para Navidad faltan'}</span>
          <CountdownTiles countdown={countdown} compact />
        </div>
        <button type="button" onClick={onOpen}>Ver celebración <ArrowRight size={16} aria-hidden="true" /></button>
      </div>
    </div>
    <div className="aula-xmas-banner-illustration">
      <span className="aula-xmas-visual-kicker">AULA EI · DICIEMBRE</span>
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
          aria-label="Cerrar bienvenida navideña"><X size={19} aria-hidden="true"/></button>
        <div className="aula-xmas-modal-copy">
          <div className="aula-xmas-modal-edition"><span aria-hidden="true" className="aula-xmas-edition-symbol">✦</span> AULA EI <span className="aula-xmas-edition-separator" aria-hidden="true" /> EDICIÓN NAVIDEÑA {countdown.year}</div>
          <span className="aula-xmas-modal-accent" aria-hidden="true" />
          <h2 id="aula-xmas-title">{countdown.arrived ? '¡Feliz Navidad!' : <>¡Ya viene <em>Navidad!</em></>}</h2>
          <p id="aula-xmas-description">En Electroingeniería celebramos un año de aprendizajes, nuevos retos y logros compartidos. Lo mejor es seguir construyendo juntos.</p>
          <div className="aula-xmas-countdown-label"><CalendarDays size={16} aria-hidden="true" />
            {countdown.arrived ? 'Una ocasión para celebrar juntos' : '25 de diciembre · Hora de Colombia'}
          </div>
          <CountdownTiles countdown={countdown} />
          <div className="aula-xmas-modal-actions">
            <button type="button" className="aula-xmas-primary" onClick={onExplore}>Continuar aprendiendo <ArrowRight size={17} aria-hidden="true" /></button>
            <button type="button" className="aula-xmas-secondary" onClick={onClose}>Volver al inicio</button>
          </div>
          <div className="aula-xmas-modal-footnote"><Snowflake size={14} aria-hidden="true" /> Un detalle especial para nuestra comunidad de aprendizaje</div>
        </div>
        <div className="aula-xmas-modal-visual" aria-hidden="true">
          <span className="aula-xmas-visual-kicker">UNA TEMPORADA PARA CRECER</span>
          <HolidayArtwork />
          <div className="aula-xmas-visual-bottom"><Sparkles size={16}/><span>Aprender. Compartir. Celebrar.</span></div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
