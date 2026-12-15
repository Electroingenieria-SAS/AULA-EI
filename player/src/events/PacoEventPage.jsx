import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Maximize, Minimize, Play, SkipForward } from 'lucide-react'
import { navigateLearner, assetUrl } from '../navigation.js'
import { isPacoFinalReviewer } from './paco-policy.js'
import { readPacoProgress } from './paco-progress.js'
import { openPacoFullscreen, closePacoFullscreen } from './paco-fullscreen.js'
import './paco-event.css'

const scenes = [
  { art: 'asset-10.webp', eyebrow: '01 / BIENVENIDA', title: 'Un campus. Un gran desafío.', text: 'Acompaña a PACO en un recorrido por Electroingeniería.' },
  { art: 'asset-06.webp', eyebrow: '02 / TU MISIÓN', title: 'Aprende haciendo.', text: 'Explora la biblioteca, el taller logístico y los tres pisos de oficinas.' },
  { art: 'asset-24.webp', eyebrow: '03 / LA META', title: 'Conquista el Campus EI.', text: 'Completa tres misiones, reclama tus medallas y desbloquea el trofeo de excelencia.' },
]
export default function PacoEventPage({ sessionUser, profile }) {
  const eligible = isPacoFinalReviewer(profile, sessionUser)
  const [preview, setPreview] = useState(() => { if(!eligible)return false;try{return sessionStorage.getItem('paco:normal:'+sessionUser.id)!=='1'}catch{return true} })
  const [intro, setIntro] = useState(() => !preview && !readPacoProgress(sessionUser?.id).started)
  const [chapter, setChapter] = useState(0)
  const [expanded, setExpanded] = useState(Boolean(document.fullscreenElement))
  const [notice, setNotice] = useState('')
  const play = useRef(null)
  const gameFrame = useRef(null)
  const id = sessionUser?.id || ''
  useEffect(() => {
    const sync = () => setExpanded(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    sync()
    return () => { document.removeEventListener('fullscreenchange', sync); void closePacoFullscreen() }
  }, [])
  useEffect(() => {
    if (!intro || chapter === scenes.length - 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setChapter(x => Math.min(x + 1, scenes.length - 1)), 3400)
    return () => clearTimeout(timer)
  }, [intro, chapter])
  useEffect(() => { if (intro) play.current?.focus() }, [intro])
  useEffect(() => { const old = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = old } }, [])
  useEffect(() => {
    function onGameMessage(event) {
      if (event.origin !== window.location.origin || event.source !== gameFrame.current?.contentWindow) return
      if(event.data?.type==='paco:normal'&&eligible){try{sessionStorage.setItem('paco:normal:'+id,'1')}catch{}setPreview(false);setIntro(false);return}
      if(event.data?.type!=='paco:exit')return
      if (document.fullscreenElement === gameFrame.current) void document.exitFullscreen().catch(() => {})
      void closePacoFullscreen()
      navigateLearner('/')
    }
    window.addEventListener('message', onGameMessage)
    return () => window.removeEventListener('message', onGameMessage)
  }, [id, eligible])
  if (!id) return null
  const pacoRelease = String(__AULA_EI_RELEASE__).replace(/[^a-zA-Z0-9_-]/g, '_')
  const pacoRoot = import.meta.env.PROD ? 'events/paco/releases/' + pacoRelease + '/' : 'events/paco/'
  const src = assetUrl(pacoRoot + 'index.html') + '?embedded=1&view=' + (preview&&eligible?'final':'normal') + '&release=' + encodeURIComponent(__AULA_EI_RELEASE__) + '#profile=' + encodeURIComponent(id) + (preview&&eligible?'&final=1':'')
  const shot = scenes[chapter]
  function exit() { void closePacoFullscreen(); navigateLearner('/') }
  async function toggle() {
    setNotice('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) openPacoFullscreen()
      else setNotice('Pantalla ampliada activa; el navegador no admite pantalla completa nativa.')
    } catch { setNotice('Puedes seguir jugando en la vista ampliada.') }
  }
  return createPortal(<main className={intro ? "paco-immersive" : "paco-immersive is-playing"} aria-label="PACO Campus EI">
    {intro && <header className="paco-immersive-bar">
      <button type="button" className="paco-chrome-button" onClick={exit} aria-label="Volver al Aula"><ArrowLeft size={18} aria-hidden="true"/> <span>Volver al Aula</span></button>
      <div className="paco-immersive-brand"><span>EI / EVENTOS</span><strong>PACO · Campus EI</strong></div>
      <button type="button" className="paco-chrome-button" onClick={toggle} aria-label={expanded ? 'Salir de pantalla completa' : 'Pantalla completa'}>{expanded ? <Minimize size={18}/> : <Maximize size={18}/>}<span>{expanded ? 'Restaurar' : 'Ampliar'}</span></button>
    </header>}
    {intro && notice && <p className="paco-immersive-notice" role="status">{notice}</p>}
    {intro ? <section className="paco-cinema" aria-label="Cinemática de bienvenida">
      <img className="paco-cinema-art" key={shot.art} src={assetUrl(pacoRoot + 'assets/' + shot.art)} alt="" />
      <div className="paco-cinema-shade"/>
      <div className="paco-cinema-copy">
        <span className="paco-cinema-kicker">{shot.eyebrow} · AULA EI</span>
        <h1>{shot.title}</h1><p>{shot.text}</p>
        <div className="paco-cinema-actions">
          <button type="button" ref={play} className="paco-play" onClick={() => setIntro(false)}><Play size={20} fill="currentColor" aria-hidden="true"/> {chapter === 2 ? 'Comenzar aventura' : 'Jugar ahora'}</button>
          {chapter < 2 && <button type="button" className="paco-cinema-next" onClick={() => setChapter(x => x+1)}>Siguiente <SkipForward size={16} aria-hidden="true"/></button>}
        </div>
      </div>
      <div className="paco-cinema-chapters" aria-label="Capítulos de bienvenida">{scenes.map((s,i)=><button key={s.art} type="button" aria-label={'Capítulo '+(i+1)} aria-current={i===chapter ? 'step' : undefined} onClick={()=>setChapter(i)}/>)}</div>
      <button type="button" className="paco-cinema-skip" onClick={()=>setIntro(false)}>Omitir cinemática <SkipForward size={15} aria-hidden="true"/></button>
    </section> : <section className="paco-immersive-game">
      <iframe ref={gameFrame} key={id+':'+(preview&&eligible?'preview':'normal')} title="Videojuego PACO Campus EI" src={src} referrerPolicy="no-referrer" allow="fullscreen" allowFullScreen/>
    </section>}
    {intro && <footer className="paco-immersive-footer">Piloto · progreso y ranking personal en este navegador · el tiempo continúa fuera de la partida</footer>}
  </main>, document.body)
}
