import React, { useEffect, useRef, useState } from 'react'
import { ArrowRight, Gamepad2, Trophy, Medal, Clock3, ChevronDown, ChevronUp, Users, Search, Crown, ArrowDown, ShieldCheck } from 'lucide-react'
import { navigateLearner, assetUrl } from '../navigation.js'
import { loadOfficialPaco, loadPacoRanking } from './paco-cloud.js'
import './paco-event.css'
import { openPacoFullscreen } from './paco-fullscreen.js'

const timeText=ms=>{const s=Math.floor(Number(ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':')}
export default function PacoEventCard({userId}){
  const [progress,setProgress]=useState(null)
  const [unavailable,setUnavailable]=useState(false)
  const rankingRef=useRef(null)
  const [expanded,setExpanded]=useState(false)
  const [query,setQuery]=useState('')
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
    let active=true;setRows(null);setRankError(false)
    const refresh=()=>loadPacoRanking(rankingMode).then(data=>{if(active){setRows(data);setRankError(false)}}).catch(()=>{if(active)setRankError(true)})
    void refresh();const timer=setInterval(refresh,20000);window.addEventListener('focus',refresh)
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[rankingMode,userId])
  const play=()=>{openPacoFullscreen();navigateLearner('/events/paco')}
  const goRanking=()=>rankingRef.current?.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'})
  const own=rows?.find(row=>row.is_me)
  const podium=rankingMode==='final'?(rows||[]).slice(0,3):[]
  const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
  const matches=(rows||[]).filter(row=>normalize(row.player_name).includes(normalize(query)))
  const shown=expanded||query.trim()?matches:matches.filter(row=>Number(row.position)<=10)
  const hasMore=shown.length<matches.length
  return <><section className="paco-launch-card" aria-label="Última actividad del año: PACO Campus EI">
    <div className="paco-launch-art"><img src={assetUrl('events/paco/assets/campus-noel.webp')} alt="" loading="eager"/><div className="paco-launch-art-label"><Gamepad2 size={20}/> Campus EI</div></div>
    <div className="paco-launch-copy">
      <div className="paco-launch-kicker"><Trophy size={15}/> GRAN ACTIVIDAD DE CIERRE 2026</div>
      <h2>PACO · Crónicas del campus</h2>
      <p>Tu última aventura del año. Explora, supera las tres misiones, reúne las medallas y alcanza el trofeo de excelencia.</p>
      <div className="paco-launch-stats"><span><Medal size={17}/> {progress?.completed||0}/3 misiones</span><span><Trophy size={17}/> {progress?.medals||0}/3 medallas</span><span><Clock3 size={17}/> Clasificación global</span></div>
      {unavailable&&<small role="status">No se pudo consultar tu progreso. Se verificará al ingresar.</small>}
      <div className="paco-launch-actions">
        <button className="paco-launch-play" type="button" onClick={play}><Gamepad2 size={23}/>{progress?'Continuar aventura':'¡Comenzar aventura!'}<ArrowRight size={22}/></button>
        <button className="paco-launch-ranking" type="button" onClick={goRanking}><Trophy size={18}/>Ver ranking global<ArrowDown size={15}/></button>
      </div>
    </div>
  </section>
  <section className="paco-contest" ref={rankingRef} aria-labelledby="paco-contest-title">
    <header className="paco-contest-head">
      <div className="paco-contest-heading"><div className="paco-contest-icon"><Trophy size={30} strokeWidth={1.6}/></div><div><p>GRAN FINAL · 2026</p><h2 id="paco-contest-title">Aliado de la mejora</h2><span>Clasificación general del concurso</span></div></div>
      <div className="paco-contest-status"><span className="paco-contest-live"><i/> {rankError?'Reconectando':'Clasificación oficial'}</span>{rankingMode==='final'&&rows&&<span><Users size={16}/> {rows.length} participantes</span>}</div>
    </header>
    <div className="paco-contest-body">
      {rankingMode==='final'&&<p className="paco-score-explainer">El número de actividades históricas define el orden principal. Entre participantes con la misma cantidad, se ordena por el total de puntos (histórico + PACO, hasta 180). La exploración no suma. Si persiste el empate, primero quien reclamó antes el trofeo y después el menor tiempo.</p>}
      {rankingMode==='final'&&podium.length>0&&<div className="paco-podium" aria-label="Primeros puestos">
        {[1,0,2].map((index)=>{const row=podium[index];if(!row)return null;const first=Number(row.position)===1;const tied=rows.filter(x=>x.position===row.position).length>1;return <article key={row.player_name+':'+index} className={'paco-podium-card paco-podium-rank-'+Math.min(Number(row.position),3)+(index===0?' paco-podium-center':'')}>
          <div className="paco-podium-medal">{first?<Crown size={25} strokeWidth={1.9}/>:<Medal size={25} strokeWidth={1.8}/>}<span>#{row.position}</span></div>
          <div className="paco-podium-name">{row.player_name}</div>
          <span className="paco-podium-meta">{row.activities} actividades{tied?' · Empate':''}</span>
          <div className="paco-podium-score">{row.total_points}<small>puntos</small></div>
          <span className="paco-podium-progress" aria-label={row.completed+' de 3 misiones'}>{[1,2,3].map(n=><i key={n} className={n<=row.completed?'done':''}/>)}</span>
          {row.first_finisher&&<span className="paco-podium-first"><Trophy size={13}/> Primer finalista</span>}
        </article>})}
      </div>}
      {rankingMode==='final'&&own&&<div className="paco-own-position"><span><ShieldCheck size={19}/> Tu clasificación</span><strong>#{own.position} <small>· {own.total_points} puntos</small></strong></div>}
      <div className="paco-contest-toolbar"><div className="paco-contest-tabs" role="group" aria-label="Tipo de clasificación">{[['final','Clasificación general'],['time','Mejores tiempos']].map(([mode,label])=><button key={mode} type="button" aria-pressed={rankingMode===mode} onClick={()=>{if(mode!==rankingMode){setRows(null);setRankingMode(mode)}setExpanded(false);setQuery('')}}>{mode==='final'?<Trophy size={16}/>:<Clock3 size={16}/>} {label}</button>)}</div><label className="paco-contest-search"><Search size={17}/><input type="search" placeholder="Buscar participante" aria-label="Buscar participante" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
      {rankingMode==='final'&&<div className="paco-contest-columns"><span>Puesto / participante</span><span>Histórico</span><span>PACO</span><span>Total</span></div>}
      {rankError&&<p className="paco-contest-message" role="status">No fue posible actualizar la clasificación. Se reintentará automáticamente.</p>}
      {rows===null&&!rankError?<p className="paco-contest-message" role="status">Consultando clasificación oficial…</p>:rows?.length===0?<p className="paco-contest-message">Aún no hay finalistas. ¡Sé el primero en completar las tres misiones!</p>:rows&&shown.length===0?<p className="paco-contest-message">No encontramos participantes con ese nombre.</p>:rows&&<ol className="paco-contest-list">{shown.map((row,i)=>rankingMode==='final'?<li key={row.player_name+':'+i} className={'paco-contest-row'+(row.is_me?' is-me':'')}><div className="paco-contest-person"><span className={'paco-contest-place place-'+Math.min(Number(row.position),4)}>#{row.position}</span><div><strong>{row.player_name}{row.is_me&&<small className="paco-you">Tú</small>}</strong><span>{row.activities} actividades · {row.completed}/3 misiones{row.first_finisher?' · Primer finalista':''}{row.ms!=null&&row.completed===3?' · '+timeText(row.ms):''}</span></div></div><span className="paco-contest-number" aria-label="Puntos históricos">{row.history_points}</span><span className="paco-contest-game" aria-label="Puntos PACO">+{row.game_points}</span><strong className="paco-contest-total" aria-label="Puntos totales">{row.total_points}</strong></li>:<li key={row.player_name+':'+i} className="paco-contest-row time-row"><div className="paco-contest-person"><span className="paco-contest-place">#{row.position}</span><strong>{row.player_name}</strong></div><strong>{timeText(row.ms)}</strong></li>)}</ol>}
      {rows&&!query.trim()&&(hasMore||expanded)&&<button type="button" className="paco-contest-more" onClick={()=>setExpanded(v=>!v)}>{expanded?<><ChevronUp size={18}/> Ver primeros puestos</>:<><ChevronDown size={18}/> Ver los {rows.length} participantes</>}</button>}
      <footer className="paco-contest-footer"><ShieldCheck size={16}/><span>Resultados oficiales actualizados automáticamente. {rankingMode==='final'?'La participación anual y PACO definen la posición; los empates se resuelven automáticamente.':''}</span></footer>
    </div>
  </section></>
}
