import React, { useEffect, useRef, useState } from 'react'
import { Minus, MessageCircle, X } from 'lucide-react'
import AvatarFigure from './AvatarFigure.jsx'
import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from '../christmas/christmas-date.js'

// Restrict the companion to browsing/learning overview screens. No exams,
// authoring forms, legal acceptance, games or avatar editing are covered.
export const COMPANION_ROUTES = Object.freeze(['home', 'catalog', 'development', 'plan'])

function sessionValue(key) {
  try { return window.sessionStorage.getItem(key) } catch { return null }
}

function writeSessionValue(key, value) {
  try { window.sessionStorage.setItem(key, value) } catch {}
}

export default function FloatingAvatarCompanion({ profile, route, suppressed = false }) {
  const userId = String(profile?.id || '')
  const compactKey = 'aula-ei-companion-compact:' + userId
  const greetingKey = 'aula-ei-companion-greeted:' + userId
  const firstName = String(profile?.full_name || 'compañero').trim().split(/\s+/)[0] || 'compañero'
  const fallback = firstName.slice(0, 2).toUpperCase()
  const [compact, setCompact] = useState(() => {
    const preference = sessionValue(compactKey)
    return preference === '1' || (preference === null && window.matchMedia('(max-width:900px)').matches)
  })
  const [greetingVisible, setGreetingVisible] = useState(false)
  const santaAudioRef = useRef(null)
  const [santaPosterFallback, setSantaPosterFallback] = useState(false)
  const [santaGreetingIndex, setSantaGreetingIndex] = useState(0)
  const [autoGreetingDismissed, setAutoGreetingDismissed] = useState(false)
  const christmasActive = isChristmasSeason()
  const santaGreetingDismissedKey = 'aula-ei-santa-greeting-dismissed:' + userId
  const seasonalGreetings = [
    '¡Feliz temporada en AULA EI!',
    '¡Cada aprendizaje es un regalo!',
    '¡Vamos a celebrar tus logros!',
    '¡Sigue creciendo con nosotros!',
    'Que tengas una Navidad llena de buenos momentos.',
  ]
  const allowed = COMPANION_ROUTES.includes(route) && !suppressed && Boolean(userId)

  useEffect(() => {
    if (christmasActive || !allowed || compact || sessionValue(greetingKey) === '1' || window.matchMedia('(max-width:900px)').matches) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'visible') return
      setGreetingVisible(true)
      writeSessionValue(greetingKey, '1')
    }, 1900)
    return () => window.clearTimeout(timer)
  }, [allowed, compact, greetingKey, christmasActive])

  useEffect(() => {
    if (!christmasActive || !allowed || compact || autoGreetingDismissed || sessionValue(santaGreetingDismissedKey) === '1') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    if (connection?.saveData) return

    const showGreeting = () => {
      if (document.visibilityState === 'hidden') return
      setSantaGreetingIndex((index) => (index + 1) % seasonalGreetings.length)
      setGreetingVisible(true)
    }
    const first = window.setTimeout(showGreeting, 10500)
    const cycle = window.setInterval(showGreeting, 47500)
    return () => { window.clearTimeout(first); window.clearInterval(cycle) }
  }, [allowed, compact, christmasActive, autoGreetingDismissed, santaGreetingDismissedKey])

  useEffect(() => {
    if (!greetingVisible) return
    const timer = window.setTimeout(() => setGreetingVisible(false), christmasActive ? 4300 : 5600)
    return () => window.clearTimeout(timer)
  }, [greetingVisible, christmasActive])

  useEffect(() => {
    if (!allowed) setGreetingVisible(false)
  }, [allowed])

  // Keep the greeting audio scoped to the Christmas companion.
  useEffect(() => {
    if (!christmasActive && santaAudioRef.current) {
      santaAudioRef.current.pause()
      santaAudioRef.current = null
    }
  }, [christmasActive])

  useEffect(() => () => { santaAudioRef.current?.pause() }, [])

  if (!allowed) return null

  const minimize = () => {
    setCompact(true)
    setGreetingVisible(false)
    writeSessionValue(compactKey, '1')
    if (christmasActive) { setAutoGreetingDismissed(true); writeSessionValue(santaGreetingDismissedKey, '1') }
  }
  const greet = () => {
    // Play only on a direct click/tap; never on automatic seasonal greetings.
    if (christmasActive) {
      try {
        if (!santaAudioRef.current) {
          santaAudioRef.current = new Audio(assetUrl('christmas/2026/Papa_Noel/ho-ho-ho.mp3'))
          santaAudioRef.current.preload = 'auto'
        } else {
          santaAudioRef.current.pause()
          santaAudioRef.current.currentTime = 0
        }
        void santaAudioRef.current.play().catch(() => {})
      } catch {
        // A blocked or unavailable sound must not interrupt the greeting.
      }
    }
    if (compact) {
      setCompact(false)
      writeSessionValue(compactKey, '0')
    }
    setGreetingVisible((current) => !current || compact)
    if (christmasActive) setSantaGreetingIndex((index) => (index + 1) % seasonalGreetings.length)
    writeSessionValue(greetingKey, '1')
  }

  const santaGif = assetUrl('christmas/2026/Papa_Noel/papa-noel.gif')
  const santaPoster = assetUrl('christmas/2026/Papa_Noel/papa-noel-reposo.png')

  return <aside className={`ei-companion-dock${compact ? ' is-compact' : ''}${christmasActive ? ' is-santa' : ''}`} aria-label={christmasActive ? 'Papá Noel de Aula EI' : 'Mi compañero de Aula EI'}>
    {!compact && greetingVisible && <div className="ei-companion-dock__bubble" id="ei-companion-greeting">
      <strong>{christmasActive ? '¡Jo, jo, jo! 🎅' : <>¡Hola, {firstName}! <span aria-hidden="true">👋</span></>}</strong>
      <span>{christmasActive ? seasonalGreetings[santaGreetingIndex] : '¡Qué bueno verte por aquí!'}</span>
      <button type="button" onClick={() => {
        setGreetingVisible(false)
        if (christmasActive) {
          setAutoGreetingDismissed(true)
          writeSessionValue(santaGreetingDismissedKey, '1')
        }
      }} aria-label="Ocultar saludo"><X size={14}/></button>
    </div>}
    <div className="ei-companion-dock__stage">
      {!compact && !christmasActive && <span className="ei-companion-dock__wave" aria-hidden="true">👋</span>}
      <button
        type="button"
        className="ei-companion-dock__portrait"
        onClick={greet}
        aria-label={christmasActive ? (compact ? 'Mostrar a Papá Noel' : 'Saludar a Papá Noel') : (compact ? 'Mostrar mi compañero de Aula EI' : 'Saludar a mi compañero de Aula EI')}
        aria-expanded={!compact && greetingVisible}
        title={compact ? 'Mostrar mi compañero' : 'Saludar'}
      >
        {christmasActive
          ? <picture className="ei-companion-dock__santa-picture">
              {!santaPosterFallback && <source media="(prefers-reduced-motion: reduce)" srcSet={santaPoster}/>}
              <img className="ei-companion-dock__santa" src={santaPosterFallback ? santaPoster : santaGif}
                alt="" width={396} height={396} decoding="async" loading="eager"
                onError={() => setSantaPosterFallback(true)}/>
            </picture>
          : <AvatarFigure avatarUrl={profile?.avatar_url} fallback={fallback} className="ei-companion-dock__figure"/>}
        {compact && <MessageCircle className="ei-companion-dock__mini-icon" size={14} aria-hidden="true"/>}
      </button>
      {!compact && <button type="button" className="ei-companion-dock__minimize" onClick={minimize}
        aria-label="Minimizar mi compañero" title="Minimizar mi compañero"><Minus size={15} aria-hidden="true"/></button>}
    </div>
  </aside>
}
