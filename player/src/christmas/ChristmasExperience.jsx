import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowRight, Gift, Snowflake, Sparkles, Star, X } from 'lucide-react'
import { getChristmasCountdown } from './christmas-date.js'

function useCountdown(interval = 1000) {
  const [countdown, setCountdown] = useState(() => getChristmasCountdown())
  useEffect(() => {
    const refresh = () => setCountdown(getChristmasCountdown())
    refresh()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, interval)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [interval])
  return countdown
}

function TreeIllustration({ compact = false }) {
  return <div className={'aula-xmas-tree-art' + (compact ? ' is-compact' : '')} aria-hidden="true">
    <span className="aula-xmas-tree-glow" />
    <Star className="aula-xmas-tree-star" size={29} fill="currentColor" strokeWidth={1.5} />
    <span className="aula-xmas-tree-layer layer-one" />
    <span className="aula-xmas-tree-layer layer-two" />
    <span className="aula-xmas-tree-layer layer-three" />
    <span className="aula-xmas-tree-trunk" />
    {Array.from({ length: 9 }, (_, index) => <i className={'aula-xmas-tree-bauble bauble-' + index} key={index} />)}
    <span className="aula-xmas-present present-one"><Gift size={22} strokeWidth={2} /></span>
    <span className="aula-xmas-present present-two"><Gift size={19} strokeWidth={2} /></span>
  </div>
}

function CountdownTiles({ countdown, compact = false }) {
  const units = [
    { label: 'Días', value: countdown.days },
    { label: 'Horas', value: countdown.hours },
    { label: 'Minutos', value: countdown.minutes },
    { label: 'Segundos', value: countdown.seconds },
  ]
  if (countdown.arrived) return <p className="aula-xmas-arrived">¡Llegó la Navidad! Que sigan creciendo tus aprendizajes.</p>
  return <div className={'aula-xmas-timer' + (compact ? ' is-compact' : '')}
    role="timer" aria-label="Cuenta regresiva hasta el 25 de diciembre, hora de Colombia">
    {units.map((unit) => <div className="aula-xmas-timer-unit" key={unit.label}>
      <strong>{String(unit.value).padStart(2, '0')}</strong>
      <small>{unit.label}</small>
    </div>)}
  </div>
}

export function ChristmasHomeBanner({ onOpen }) {
  const countdown = useCountdown(30000)
  return <section className="aula-xmas-home-banner" aria-label="Temporada navideña en Aula EI">
    <div className="aula-xmas-home-copy">
      <span className="aula-xmas-eyebrow"><Snowflake size={16} /> Temporada navideña 2026 <Sparkles size={15}/></span>
      <h2>La magia de aprender también se celebra.</h2>
      <p>Esta Navidad, cada nuevo conocimiento es un regalo para tu futuro.</p>
      <div className="aula-xmas-home-bottom">
        <CountdownTiles countdown={countdown} compact />
        <button type="button" onClick={onOpen}><Gift size={17}/> ¡Ya viene Navidad! <ArrowRight size={16}/></button>
      </div>
    </div>
    <TreeIllustration compact />
    <span className="aula-xmas-banner-snow" aria-hidden="true" />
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
      <section className="aula-xmas-modal" role="dialog" aria-modal="true"
        aria-labelledby="aula-xmas-title" aria-describedby="aula-xmas-description" ref={modalRef}>
        <div className="aula-xmas-modal-top">
          <span className="aula-xmas-modal-top-mark"><Snowflake size={16} /> AULA EI CELEBRA LA NAVIDAD <Snowflake size={16}/></span>
          <button className="aula-xmas-close" ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar bienvenida navideña"><X size={20}/></button>
        </div>
        <div className="aula-xmas-modal-content">
          <div className="aula-xmas-modal-copy">
            <span className="aula-xmas-holiday-kicker"><Sparkles size={17}/> Una época para compartir y crecer</span>
            <h2 id="aula-xmas-title">{countdown.arrived ? '¡Feliz Navidad!' : '¡Ya viene Navidad!'}</h2>
            <p id="aula-xmas-description">Que la alegría de esta temporada ilumine cada meta y cada aprendizaje en nuestra familia Electroingeniería.</p>
            <div className="aula-xmas-countdown-label"><Star size={16} fill="currentColor"/>
              {countdown.arrived ? 'Hoy celebramos juntos' : 'Cuenta regresiva hasta el 25 de diciembre'}
            </div>
            <CountdownTiles countdown={countdown}/>
          </div>
          <TreeIllustration />
        </div>
        <div className="aula-xmas-modal-footer">
          <span>Aprender, crecer y celebrar juntos <span aria-hidden="true">✦</span></span>
          <div className="aula-xmas-modal-actions">
            <button type="button" className="aula-xmas-secondary" onClick={onClose}>Cerrar</button>
            <button type="button" className="aula-xmas-primary" onClick={onExplore}><Gift size={18}/> Explorar capacitaciones <ArrowRight size={16}/></button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
