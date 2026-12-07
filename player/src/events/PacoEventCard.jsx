import React, { useEffect, useState } from 'react'
import { ArrowRight, Gamepad2 } from 'lucide-react'
import { assetUrl, navigateLearner } from '../navigation.js'
import { readPacoProgress } from './paco-progress.js'
import './paco-event.css'
import { openPacoFullscreen } from './paco-fullscreen.js'

export default function PacoEventCard({ userId }) {
  const [progress, setProgress] = useState(() => readPacoProgress(userId))
  useEffect(() => {
    const refresh = () => setProgress(readPacoProgress(userId))
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh) }
  }, [userId])
  return <section className="home-development-entry paco-institutional-entry" aria-label="Evento especial PACO Campus EI">
    <div className="home-development-entry-mark paco-institutional-mark"><Gamepad2 size={22} aria-hidden="true"/></div>
    <div className="paco-institutional-copy">
      <strong>PACO · Campus EI</strong>
      <span>Explora el campus, completa las tres misiones y consigue el trofeo de excelencia.</span>
      <div className="paco-institutional-meta"><span>Evento especial</span><span>{progress.available ? progress.completed + ' de 3 misiones' : 'Progreso local no disponible'}</span>{progress.rank !== null && <span>Marca personal #{progress.rank}</span>}</div>
    </div>
    <button type="button" onClick={() => { openPacoFullscreen(); navigateLearner('/events/paco') }}>{progress.started ? 'Continuar partida' : 'Jugar ahora'} <ArrowRight size={17} aria-hidden="true"/></button>
  </section>
}
