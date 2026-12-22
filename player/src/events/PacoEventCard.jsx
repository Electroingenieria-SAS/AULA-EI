import React, { useEffect, useState } from 'react'
import { ArrowRight, Gamepad2, Trophy, Medal, Clock3 } from 'lucide-react'
import { navigateLearner, assetUrl } from '../navigation.js'
import { loadOfficialPaco, loadPacoRanking } from './paco-cloud.js'
import './paco-event.css'
import { openPacoFullscreen } from './paco-fullscreen.js'

const timeText=ms=>{const s=Math.floor(Number(ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':')}
export default function PacoEventCard({userId}){
  const [progress,setProgress]=useState(null)
  const [unavailable,setUnavailable]=useState(false)
  const [ranking,setRanking]=useState(false)
  const [rankingMode,setRankingMode]=useState('final')
  const [rows,setRows]=useState(null)
  const [rankError,setRankError]=useState(false)
  useEffect(()=>{
    let active=true
    const refresh=()=>loadOfficialPaco(userId).then(row=>{if(active){setProgress(row);setUnavailable(false)}}).catch(()=>{if(active)setUnavailable(true)})
    void refresh();window.addEventListener('focus',refresh)
    return()=>{active=false;window.removeEventListener('focus',refresh)}
  },[userId])
  useEffect(()=>{
    if(!ranking)return
    let active=true;setRows(null);setRankError(false)
    const refresh=()=>loadPacoRanking(rankingMode).then(data=>{if(active){setRows(data);setRankError(false)}}).catch(()=>{if(active)setRankError(true)})
    void refresh();const timer=setInterval(refresh,20000);window.addEventListener('focus',refresh)
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[ranking,rankingMode])
  const play=()=>{openPacoFullscreen();navigateLearner('/events/paco')}
  return <section className="paco-launch-card" aria-label="Última actividad del año: PACO Campus EI">
    <div className="paco-launch-art"><img src={assetUrl('events/paco/assets/campus-noel.webp')} alt="" loading="eager"/><div className="paco-launch-art-label"><Gamepad2 size={20}/> Campus EI</div></div>
    <div className="paco-launch-copy">
      <div className="paco-launch-kicker"><Trophy size={15}/> GRAN ACTIVIDAD DE CIERRE 2026</div>
      <h2>PACO · Crónicas del campus</h2>
      <p>Tu última aventura del año. Explora, supera las tres misiones, reúne las medallas y alcanza el trofeo de excelencia.</p>
      <div className="paco-launch-stats"><span><Medal size={17}/> {progress?.completed||0}/3 misiones</span><span><Trophy size={17}/> {progress?.medals||0}/3 medallas</span><span><Clock3 size={17}/> Clasificación global</span></div>
      {unavailable&&<small role="status">No se pudo consultar tu progreso. Se verificará al ingresar.</small>}
      <div className="paco-launch-actions">
        <button className="paco-launch-play" type="button" onClick={play}><Gamepad2 size={23}/>{progress?'Continuar aventura':'¡Comenzar aventura!'}<ArrowRight size={22}/></button>
        <button className="paco-launch-ranking" type="button" aria-expanded={ranking} onClick={()=>setRanking(v=>!v)}><Trophy size={18}/>{ranking?'Cerrar ranking':'Ver ranking global'}</button>
      </div>
    </div>
    {ranking&&<div className="paco-launch-leaderboard paco-rank-final">
      <div className="paco-ranking-header"><h3>Aliado de la mejora · Clasificación final 2026</h3><div>{[['final','Clasificación final'],['time','Mejores tiempos']].map(([mode,label])=><button type="button" key={mode} aria-pressed={rankingMode===mode} onClick={()=>setRankingMode(mode)}>{label}</button>)}</div></div>
      {rankingMode==='final'&&<><p className="paco-score-explainer">Tu participación durante el año + hasta 180 puntos de PACO (misiones, medallas, trofeo y tiempo). La exploración no suma. En empate, primero quien reclamó antes que todos el trofeo; después, el menor tiempo.</p><div className="paco-score-columns"><span>Puesto / participante</span><span>Histórico</span><span>PACO</span><span>Total</span></div></>}
      {rankError?<p role="alert">No se pudo consultar la clasificación. Se reintentará automáticamente.</p>:rows===null?<p role="status">Consultando clasificación oficial…</p>:rows.length===0?<p>Aún no hay finalistas. ¡Sé el primero en completar las tres misiones!</p>:<ol>{rows.map((row,i)=>rankingMode==='final'?<li key={row.player_name+':'+i} className={'paco-score-row'+(row.is_me?' paco-score-me':'')}><span className="paco-score-person"><b>#{row.position}</b><span><strong>{row.player_name}{row.is_me?' · Tú':''}</strong><small>{row.activities} actividades · {row.completed}/3 misiones{row.first_finisher?' · Primer finalista':''}{row.ms!=null&&row.completed===3?' · '+timeText(row.ms):''}{!row.account_linked?' · Cuenta por asociar':''}</small></span></span><span className="paco-score-cell" aria-label="Puntos históricos">{row.history_points}</span><span className="paco-score-cell" aria-label="Puntos PACO">+{row.game_points}</span><strong className="paco-score-total" aria-label="Puntos totales">{row.total_points}</strong></li>:<li key={row.player_name+':'+i}><b>#{row.position}</b><span>{row.player_name}</span><strong>{rankingMode==='explore'?row.points+' pts · ':''}{timeText(row.ms)}</strong></li>)}</ol>}
    </div>}
  </section>
}
