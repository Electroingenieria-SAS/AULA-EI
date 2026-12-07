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
  const metric = (value, total) => progress.available ? value + '/' + total : '—'
  return <section className="paco-home-card" aria-label="Evento especial PACO Campus EI">
    <div className="paco-home-art" aria-hidden="true"><img src={assetUrl('events/paco/assets/asset-10.webp')} alt="" loading="lazy" decoding="async" /></div>
    <div className="paco-home-content">
      <span className="paco-home-kicker"><Gamepad2 size={15} aria-hidden="true"/> EVENTO ESPECIAL · PILOTO</span>
      <h2>PACO · Campus EI</h2>
      <p>Explora, completa misiones y desbloquea recompensas.</p>
      <dl className="paco-home-stats">
        <div><dt>Misiones</dt><dd>{metric(progress.completed, 3)}</dd></div>
        <div><dt>Premios</dt><dd>{metric(progress.claimed, 4)}</dd></div>
        <div><dt>Ranking local</dt><dd>{progress.rank === null ? '—' : '#' + progress.rank}</dd></div>
      </dl>
      <div className="paco-home-bottom"><small>{!progress.available ? 'Progreso no disponible' : progress.practice ? 'Modo práctica · sin ranking' : 'Progreso en este navegador'}</small><button type="button" onClick={() => { openPacoFullscreen(); navigateLearner('/events/paco') }}>{progress.started ? 'Continuar partida' : 'Jugar ahora'} <ArrowRight size={16} aria-hidden="true"/></button></div>
    </div>
  </section>
}
