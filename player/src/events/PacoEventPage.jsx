import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LockKeyhole, ShieldCheck, Cloud, CloudOff } from 'lucide-react'
import { navigateLearner, assetUrl } from '../navigation.js'
import { isPacoFinalReviewer } from './paco-policy.js'
import { loadOfficialPaco, saveOfficialPaco, loadPacoRanking, verifyPacoReviewer } from './paco-cloud.js'
import { closePacoFullscreen } from './paco-fullscreen.js'
import './paco-event.css'

export default function PacoEventPage({ sessionUser, profile }) {
  const id=sessionUser?.id||''
  const eligible=isPacoFinalReviewer(profile,sessionUser)
  const [view,setView]=useState('normal')
  const [cloud,setCloud]=useState(null)
  const [loading,setLoading]=useState(true)
  const [loadError,setLoadError]=useState(false)
  const [retry,setRetry]=useState(0)
  const [sync,setSync]=useState('saved')
  const [gate,setGate]=useState(false)
  const [password,setPassword]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const gameFrame=useRef(null),initial=useRef(null),revision=useRef(0),pending=useRef([]),running=useRef(null),unlocked=useRef(false),nonce=useRef(''),alive=useRef(true),modeRef=useRef('normal')
  const outboxKey='aula-ei:event:paco:v10:'+id+':official-outbox'
  function persistOutbox(){try{if(pending.current.length)localStorage.setItem(outboxKey,JSON.stringify({revision:revision.current,queue:pending.current}));else localStorage.removeItem(outboxKey)}catch{}}
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;unlocked.current=false;void closePacoFullscreen()}},[])
  useEffect(()=>{
    let active=true;setLoading(true);setLoadError(false)
    loadOfficialPaco(id).then(async row=>{if(!active)return;initial.current=row?.snapshot||null;revision.current=Number(row?.revision||0);try{const saved=JSON.parse(localStorage.getItem(outboxKey)||'null');if(saved?.revision===revision.current&&Array.isArray(saved.queue))pending.current=saved.queue.filter(s=>s?.v===1&&s?.run?.practice===false);else if(saved)localStorage.removeItem(outboxKey)}catch{};if(pending.current.length&&!await drain())throw Error('Pending progress');if(!active)return;setCloud(row||{});setLoading(false)}).catch(()=>{if(active){setLoadError(true);setLoading(false)}})
    return()=>{active=false}
  },[id,retry])
  useLayoutEffect(()=>{
    if(!cloud)return
    // The game receives only its own snapshot, never an Aula token or password.
    window.__pacoOfficialInit=(child,profileId)=>child===gameFrame.current?.contentWindow&&profileId===id&&modeRef.current==='normal'?{snapshot:initial.current}:null
    window.__pacoReviewGrant=(child,profileId,token)=>eligible&&unlocked.current&&child===gameFrame.current?.contentWindow&&profileId===id&&token===nonce.current&&modeRef.current!=='normal'
    return()=>{delete window.__pacoOfficialInit;delete window.__pacoReviewGrant}
  },[cloud,id,eligible])
  function drain(){
    if(running.current)return running.current
    running.current=(async()=>{
      while(pending.current.length){
        const snap=pending.current[0]
        try{
          if(alive.current)setSync('saving')
          revision.current=await saveOfficialPaco(snap,revision.current)
          initial.current=snap
          pending.current.shift();persistOutbox()
          if(alive.current)setSync('saved')
        }catch(e){
          if(alive.current)setSync(e?.code==='40001'||String(e?.message).includes('PACO_CONFLICT')?'conflict':'error')
          return false
        }
      }
      return true
    })().finally(()=>{running.current=null})
    return running.current
  }
  function enqueue(snapshot){
    if(snapshot?.run?.practice!==false||snapshot.v!==1)return
    // Preserve every mission milestone in order; coalesce movement-only snapshots.
    const key=s=>s?.run?.id+':'+JSON.stringify(Object.values(s?.run?.missions||{}).map(m=>[m.start,m.end,m.claimed]))+':'+s?.run?.grandClaimed+':'+s?.run?.started
    const p=pending.current
    if(p.length>1&&key(p.at(-1))===key(snapshot))p[p.length-1]=snapshot
    else p.push(snapshot)
    persistOutbox();void drain()
  }
  useEffect(()=>{
    const onMessage=event=>{
      if(event.origin!==location.origin||event.source!==gameFrame.current?.contentWindow)return
      const message=event.data||{}
      if(message.type==='paco:save'&&modeRef.current==='normal'){enqueue(message.snapshot);return}
      if(message.type==='paco:rank-request'&&modeRef.current==='normal'){
        const child=event.source,explore=message.explore===true
        void drain().then(()=>loadPacoRanking(explore)).then(rows=>child.postMessage({type:'paco:rank-response',explore,rows},location.origin)).catch(()=>child.postMessage({type:'paco:rank-response',explore,error:true},location.origin));return
      }
      if(message.type==='paco:normal'&&unlocked.current){unlocked.current=false;nonce.current='';modeRef.current='normal';setView('normal');return}
      if(message.type==='paco:final'&&eligible&&unlocked.current&&modeRef.current==='test'){modeRef.current='final';setView('final');return}
      if(message.type==='paco:exit')void exit()
    }
    window.addEventListener('message',onMessage)
    const retrySave=()=>{if(pending.current.length)void drain()}
    window.addEventListener('online',retrySave)
    const timer=setInterval(retrySave,5000)
    return()=>{window.removeEventListener('message',onMessage);window.removeEventListener('online',retrySave);clearInterval(timer)}
  },[id,eligible])
  async function exit(){
    const ok=await drain()
    if(!ok){setNotice('Hay progreso pendiente de sincronizar. Reintenta antes de salir.');return}
    await closePacoFullscreen();navigateLearner('/')
  }
  async function unlock(e){
    e.preventDefault()
    if(!eligible||busy)return
    setBusy(true);setNotice('')
    const secret=password;setPassword('')
    try{
      if(!await verifyPacoReviewer(profile,sessionUser,secret)){setNotice('No fue posible validar tu contraseña.');return}
      if(!await drain()){setNotice('Sincroniza la partida antes de abrir el laboratorio.');return}
      if(!alive.current)return
      nonce.current=crypto.randomUUID();unlocked.current=true;modeRef.current='test';setGate(false);setView('test')
    }catch{setNotice('No fue posible validar tu acceso. Intenta nuevamente.')}
    finally{setBusy(false)}
  }
  if(!id)return null
  const release=String(__AULA_EI_RELEASE__).replace(/[^a-zA-Z0-9_-]/g,'_')
  const root=import.meta.env.PROD?'events/paco/releases/'+release+'/':'events/paco/'
  const src=assetUrl(root+'index.html')+'?embedded=1&view='+view+'&release='+encodeURIComponent(__AULA_EI_RELEASE__)+'#profile='+encodeURIComponent(id)+(view!=='normal'?'&review='+encodeURIComponent(nonce.current):'')+(view==='final'?'&final=1':'')
  return createPortal(<main className="paco-immersive is-playing" aria-label="PACO Campus EI">
    {loading||loadError?<section className="paco-cloud-wait"><Cloud size={32}/><h1>{loading?'Preparando tu aventura…':'No se pudo conectar con PACO'}</h1><p>{loading?'Recuperando tu partida oficial de Supabase.':'Tu progreso no se reemplazará con una partida vacía.'}</p>{loadError&&<button type="button" onClick={()=>setRetry(x=>x+1)}>Reintentar conexión</button>}<button type="button" onClick={()=>void exit()}>Volver al Aula</button></section>
    :<section className="paco-immersive-game"><iframe ref={gameFrame} key={id+':'+view} title="Videojuego PACO Campus EI" src={src} referrerPolicy="no-referrer" allow="fullscreen" allowFullScreen/></section>}
    {!loading&&!loadError&&eligible&&view==='normal'&&<button type="button" className="paco-admin-trigger" onClick={()=>{setNotice('');setGate(true)}}><LockKeyhole size={15}/> Laboratorio privado</button>}
    {view!=='normal'&&<button type="button" className="paco-admin-trigger" onClick={()=>{unlocked.current=false;nonce.current='';modeRef.current='normal';setView('normal')}}><ShieldCheck size={15}/> Regresar a partida oficial</button>}
    {view==='normal'&&(sync==='error'||sync==='conflict')&&<div className="paco-sync-alert" role="alert"><CloudOff size={18}/><span>{sync==='conflict'?'Hay otra sesión más reciente. Recarga para recuperar el progreso oficial.':'Sin conexión con Supabase. Tu progreso está pendiente de sincronización.'}</span><button type="button" onClick={()=>sync==='conflict'?location.reload():void drain()}>{sync==='conflict'?'Recargar':'Reintentar'}</button></div>}
    {gate&&eligible&&view==='normal'&&<div className="paco-admin-backdrop"><form className="paco-admin-panel" onSubmit={unlock} aria-label="Validar superadministrador">
      <LockKeyhole size={32}/><h2>Laboratorio de PACO</h2><p>Confirma tu contraseña de Aula EI. Las pruebas no afectan las partidas ni el ranking global.</p>
      <label htmlFor="paco-admin-password">Contraseña de Aula EI</label><input id="paco-admin-password" autoFocus type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required disabled={busy}/>
      {notice&&<p role="alert">{notice}</p>}<button type="submit" disabled={busy}>{busy?'Validando…':'Desbloquear laboratorio'}</button><button type="button" disabled={busy} onClick={()=>{setGate(false);setPassword('');setNotice('')}}>Cancelar</button>
    </form></div>}
  </main>,document.body)
}
