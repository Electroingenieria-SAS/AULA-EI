import React, { useState } from 'react'
import { navigateLearner, assetUrl } from '../navigation.js'
import './paco-event.css'

export default function PacoEventPage({ sessionUser }) {
  const [playing, setPlaying] = useState(false)
  const id = sessionUser?.id || ''
  if (!id) return null
  const src = assetUrl('events/paco/index.html') + '#profile=' + encodeURIComponent(id)
  return <main className="paco-event-page">
    <header className="paco-event-header"><div><span>EVENTO ESPECIAL · PILOTO</span><h1>PACO · Campus EI</h1><p>Explora siete escenarios, resuelve tres misiones y consigue el trofeo de excelencia.</p></div><button type="button" onClick={() => navigateLearner('/')}>Volver al Aula</button></header>
    <p className="paco-event-notice" role="note">Versión de prueba V9. El progreso y la clasificación personal se guardan en este navegador, separados por cuenta. No generan certificados, puntos corporativos ni resultados oficiales.</p>
    {!playing ? <section className="paco-event-start"><img src={assetUrl('events/paco/assets/asset-00.webp')} alt="Mapa pixel art del Campus EI" decoding="async"/><button type="button" onClick={() => setPlaying(true)}>Entrar al campus</button></section> : <section className="paco-event-game"><iframe title="Videojuego PACO Campus EI" src={src} referrerPolicy="no-referrer" allow="fullscreen" allowFullScreen /><p>Flechas o WASD para caminar · E para interactuar · controles táctiles disponibles.</p></section>}
  </main>
}
