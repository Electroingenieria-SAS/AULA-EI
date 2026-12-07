import React, { useEffect, useRef, useState } from 'react'
import { navigateLearner, assetUrl } from '../navigation.js'
import './paco-event.css'

export default function PacoEventPage({ sessionUser }) {
  const game = useRef(null)
  const [expanded, setExpanded] = useState(false)
  const [notice, setNotice] = useState('')
  const id = sessionUser?.id || ''
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === game.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function toggleFullscreen() {
    setNotice('')
    try {
      if (document.fullscreenElement === game.current) await document.exitFullscreen()
      else if (game.current?.requestFullscreen) await game.current.requestFullscreen()
      else setNotice('La pantalla completa no está disponible en este dispositivo.')
    } catch { setNotice('No fue posible activar la pantalla completa. Puedes seguir jugando aquí.') }
  }
  if (!id) return null
  const src = assetUrl('events/paco/index.html') + '#profile=' + encodeURIComponent(id)
  return <main className="paco-event-page">
    <header className="paco-event-header"><div><span>EVENTO ESPECIAL · PILOTO</span><h1>PACO · Campus EI</h1><p>Explora siete escenarios, resuelve tres misiones y consigue el trofeo de excelencia.</p></div><button type="button" onClick={() => navigateLearner('/')}>Volver al Aula</button></header>
    <p className="paco-event-notice" role="note">Piloto V9. Tu progreso y clasificación personal se guardan en este navegador, por cuenta. No son resultados oficiales ni generan certificados o puntos corporativos. El reloj continúa al salir del juego.</p>
    <section className="paco-event-game" ref={game}>
      <div className="paco-event-toolbar"><small>Flechas o WASD · E para interactuar · controles táctiles</small><button type="button" onClick={toggleFullscreen}>{expanded ? 'Salir de pantalla completa' : 'Pantalla completa'}</button></div>
      {notice && <p role="status">{notice}</p>}
      <iframe key={id} title="Videojuego PACO Campus EI" src={src} referrerPolicy="no-referrer" allow="fullscreen" allowFullScreen />
    </section>
  </main>
}
