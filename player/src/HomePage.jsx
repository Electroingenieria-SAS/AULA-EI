import { canAccessPacoEvent } from './events/paco-policy.js'
import { SeasonalTitle } from './christmas/SeasonalTitle.jsx'
import './christmas/christmas-piano.css'
import React, { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Briefcase, CheckCircle2, Clock3, GraduationCap, TrendingUp, Layers3, LockKeyhole, PlayCircle, ShieldCheck, Sparkles, Target, Trophy, BrainCircuit, Music2 } from 'lucide-react'
import { navigateLearner, openLearnerCourse, appUrl } from './navigation.js'
import { signedAsset, supabase } from './supabase.js'
import { cachedQuery } from '../../src/data-cache.js'
import { learningPriorities } from './learning-priorities.js'
import { ChristmasHomeBanner } from './christmas/ChristmasExperience.jsx'
import NewYearNotice from './christmas/NewYearNotice.jsx'
import { isChristmasSeason } from './christmas/christmas-date.js'
import { BannerSnow } from './christmas/ChristmasAtmosphere.jsx'
import { assetUrl } from './navigation.js'

const ChristmasPiano = React.lazy(() => import('./christmas/ChristmasPiano.jsx'))

export default function HomePage({ profile, sessionUser, onChristmasOpen, holidayPhase = 'off' }) {
  const [enrollments, setEnrollments] = useState([])
  const [certificates, setCertificates] = useState([])
  const [hiddenCount, setHiddenCount] = useState(0)
  const [trainingProfile, setTrainingProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [pianoOpen, setPianoOpen] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')
    ;(async () => {
      try {
        const userId = sessionUser?.id
        if (!userId) return

        const snapshot = await cachedQuery('home:snapshot:' + userId, async () => {
          const result = await supabase.rpc('get_my_home_snapshot')
          if (result.error) throw result.error
          return result.data || {}
        }, { ttl: 45000, force: revision > 0 })

        if (!alive) return
        const raw = Array.isArray(snapshot.enrollments) ? snapshot.enrollments : []
        const visible = raw.filter((item) => item?.course?.id)
        setEnrollments(visible)
        setHiddenCount(raw.length - visible.length)
        setCertificates(Array.isArray(snapshot.certificates) ? snapshot.certificates : [])
        setTrainingProfile(snapshot.training_profile || null)
      } catch (cause) {
        if (alive) setError(cause?.message || 'No pudimos cargar tu información de formación.')
      } finally {
        if (alive) setLoading(false)
      }
    })()

    return () => { alive = false }
  }, [sessionUser?.id, revision])

  const firstName = useMemo(() => String(profile?.full_name || 'Colaborador').trim().split(/\s+/)[0] || 'Colaborador', [profile?.full_name])
  const priorities = useMemo(() => learningPriorities(enrollments, certificates), [enrollments, certificates])

  return <main className="learner-home-page">
    <section className="home-original-hero">
      {isChristmasSeason() && <BannerSnow />}
      <div className="home-hero-motion" aria-hidden="true"><i /><i /><i /><i /></div>
      <div>
        <span className="home-hero-pill"><Sparkles size={15} /> Tu espacio de aprendizaje</span>
        <h1><SeasonalTitle ornament="hat" text={loading ? 'Preparando tu formación…' : error && !enrollments.length ? 'No pudimos cargar tu formación.' : priorities.next ? 'Tu siguiente paso está listo.' : 'Tu formación, al día.'}/></h1>
        <p>{loading ? 'Estamos organizando tus capacitaciones.' : error && !enrollments.length ? 'Reintenta la consulta para recuperar tus capacitaciones y certificados.' : priorities.next
          ? `${firstName}, tienes ${priorities.pending} capacitación(es) pendiente(s). Continúa tu formación cuando estés listo.`
          : `${firstName}, no tienes capacitaciones pendientes. Puedes consultar tu historial y certificados.`}</p>
        {!loading && priorities.next && <div className="home-next-course">
          <strong>{priorities.next.course.title}</strong>
          <span><Clock3 size={15}/>{priorities.nextLabel}</span>
        </div>}
        <div className="home-hero-actions">
          <button className="home-yellow-button" disabled={Boolean(error && !enrollments.length)} onClick={() => priorities.next
            ? openLearnerCourse(priorities.next.course.id)
            : navigateLearner('/catalog')}>
            <PlayCircle size={17}/> {priorities.next ? 'Continuar siguiente capacitación' : 'Ver mis capacitaciones'}
          </button>
          {['creador_contenido','revisor','admin','super_admin'].includes(String(profile?.role || '')) &&
            <button className="home-glass-button" onClick={() => navigateLearner('/studio')}><ShieldCheck size={18} /> Gestión Aula EI</button>}
        </div>
      </div>
      <div className="home-hero-metric"><strong>{certificates.length}</strong><span>Certificados obtenidos</span></div>
      {isChristmasSeason() && <img className="aula-xmas-hero-presents" src={assetUrl('christmas/2026/Decoracion/regalos-navidenos.webp')} alt="" aria-hidden="true" width={640} height={640} decoding="async" loading="lazy"/>}
    </section>

    {isChristmasSeason() && <ChristmasHomeBanner onOpen={onChristmasOpen} />}
    {isChristmasSeason() && <section className="aula-piano-invite" aria-label="Rincón de villancicos de Aula EI">
      <div className="aula-piano-invite__icon"><Music2 size={26} aria-hidden="true"/></div>
      <div className="aula-piano-invite__copy"><strong>Rincón de villancicos</strong>
        <span>Un piano de Navidad para tocar libremente o aprender tus melodías favoritas.</span>
      </div>
      <button type="button" className="aula-piano-invite__action" onClick={() => setPianoOpen(true)}>Tocar el piano <ArrowRight size={17} aria-hidden="true"/></button>
    </section>}
    {pianoOpen && <React.Suspense fallback={null}><ChristmasPiano onClose={() => setPianoOpen(false)}/></React.Suspense>}
    {holidayPhase === 'newyear-only' && <NewYearNotice />}

    {canAccessPacoEvent(profile) && <section className="home-development-entry" aria-label="Evento especial Campus EI"><div className="home-development-entry-mark"><Trophy size={22} aria-hidden="true"/></div><div><strong>Evento especial · PACO Campus EI</strong><span>Explora el campus, completa tres misiones y desbloquea el trofeo de excelencia. Piloto de desarrollo.</span></div><button type="button" onClick={() => navigateLearner('/events/paco')}>Explorar campus <ArrowRight size={17}/></button></section>}

    {error && <div className="home-warning" role="alert">No fue posible actualizar la información de Aula EI. <button type="button" onClick={() => setRevision((value) => value + 1)}>Reintentar</button></div>}

    {hiddenCount > 0 && <div className="home-warning">Hay {hiddenCount} asignación(es) que todavía no están visibles porque la capacitación no está publicada o no tiene permisos activos.</div>}

    <section className={'home-metric-grid ' + (loading ? 'is-loading' : '')}>
      <article><BookOpen /><div><span>Asignadas visibles</span><strong>{loading ? '—' : enrollments.length}</strong></div></article>
      <article><GraduationCap /><div><span>Certificadas</span><strong>{loading ? '—' : certificates.length}</strong></div></article>
      <article><BookOpen /><div><span>Por completar</span><strong>{loading ? '—' : priorities.pending}</strong></div></article>
      <article><Clock3 /><div><span>Plazo vencido o próximos 7 días</span><strong>{loading ? '—' : priorities.dueSoon}</strong></div></article>
    </section>

    <section className="home-development-entry" aria-label="Resumen de mi desarrollo">
      <div className="home-development-entry-mark"><TrendingUp size={22}/></div>
      <div><strong>Mi desarrollo profesional</strong>
        <span>Competencias, rutas formativas, vencimientos y certificados, todo en un solo lugar.</span>
      </div>
      <button type="button" onClick={() => navigateLearner('/development')}>Ver mi desarrollo <ArrowRight size={17}/></button>
    </section>

    <section className="home-development-entry" aria-label="Mi plan de formación">
      <div className="home-development-entry-mark"><Layers3 size={22}/></div>
      <div><strong>Mi plan de formación</strong>
        <span>Prioriza lo urgente, continúa los cursos habilitados y consulta tus próximos compromisos.</span>
      </div>
      <button type="button" onClick={() => navigateLearner('/plan')}>Abrir mi plan <ArrowRight size={17}/></button>
    </section>

    <section className="home-development-entry" aria-label="Entrenador inteligente de Aula EI">
      <div className="home-development-entry-mark"><BrainCircuit size={22}/></div>
      <div><strong>Mi entrenador · Aula EI Inteligente</strong>
        <span>Consulta el tutor de estudio, refuerza conocimientos con juegos adaptativos y avanza en tus misiones.</span>
      </div>
      <button type="button" onClick={() => navigateLearner('/coach')}>Abrir entrenador <ArrowRight size={17}/></button>
    </section>

    {trainingProfile?.position && <section className="home-training-route-card">
      <div className="home-training-route-head">
        <span className="home-training-route-icon"><Briefcase size={22} /></span>
        <div>
          <span>MI RUTA FORMATIVA</span>
          <h2>{trainingProfile.position.name}</h2>
          <p>{trainingProfile.position.department || 'Ruta de formación asociada a tu cargo actual.'}</p>
          {trainingProfile.supervisor?.name && <small className="home-training-supervisor">Supervisor: {trainingProfile.supervisor.name}</small>}
        </div>
      </div>
      <div className="home-training-route-content">
        <div>
          <strong><Target size={16} /> Competencias esperadas</strong>
          <div className="home-training-chip-list">
            {(trainingProfile.competencies || []).slice(0,8).map((item) => <span key={item.id} className={Number(item.gap || 0) === 0 ? 'is-complete' : ''}>
              {item.name}<b>{item.achieved_level || 0}/{item.required_level}</b>
            </span>)}
            {!trainingProfile.competencies?.length && <small>Aún no hay competencias configuradas para este cargo.</small>}
          </div>
        </div>
        <div>
          <strong><Layers3 size={16} /> Rutas y desbloqueo progresivo</strong>
          <div className="home-training-path-list">
            {(trainingProfile.paths || []).map((item) => {
              const pathCourses = item.courses || []
              const nextCourse = pathCourses.find((course) => course.unlocked && !course.completed)
              return <article className="home-training-path-progress" key={item.id}>
                <div className="home-training-path-title">
                  <span><Layers3 size={14} /> {item.name}</span>
                  <b>{Math.round(Number(item.progress_percent || 0))}%</b>
                </div>
                <div className="home-training-path-track"><i style={{ width: Math.max(0, Math.min(100, Number(item.progress_percent || 0))) + '%' }} /></div>
                <div className="home-training-path-steps">
                  {pathCourses.slice(0,6).map((course) => <span key={course.course_id} title={course.title} className={course.completed ? 'done' : course.unlocked ? 'ready' : 'locked'}>
                    {course.completed ? <CheckCircle2 size={13} /> : course.unlocked ? <BookOpen size={13} /> : <LockKeyhole size={13} />}
                    {course.title}
                  </span>)}
                </div>
                {nextCourse && <button onClick={() => openLearnerCourse(nextCourse.course_id)}>Continuar ruta <ArrowRight size={14} /></button>}
              </article>
            })}
            {!trainingProfile.paths?.length && <small>Aún no hay rutas vinculadas a este cargo.</small>}
          </div>
        </div>
      </div>
    </section>}

    <section className="home-section-heading">
      <div><span>CONTINUAR APRENDIZAJE</span><h2>Capacitaciones asignadas</h2><p>Abre cualquier capacitación desde aquí sin perder la navegación principal.</p></div>
      <button onClick={() => navigateLearner('/catalog')}>Ver todas</button>
    </section>

    {loading ? <div className="home-course-grid">{Array.from({ length: 3 }).map((_,i)=><div className="home-course-skeleton" key={i} />)}</div> :
      enrollments.length ? <div className="home-course-grid">{enrollments.slice(0,6).map((item)=><HomeCourseCard key={item.id} item={item} />)}</div> :
      <div className="home-empty"><BookOpen size={30}/><h3>Aún no tienes capacitaciones visibles</h3><p>Cuando te asignen una capacitación publicada aparecerá aquí.</p></div>}

    <section className="home-section-heading section-spacing-top">
      <div><span>CERTIFICACIÓN</span><h2>Mis certificados</h2><p>Consulta los certificados que ya has obtenido.</p></div>
    </section>

    {loading ? <div className="home-certificate-loading" aria-hidden="true">{Array.from({ length: 2 }).map((_, index) => <i key={index} />)}</div> :
      certificates.length ? <div className="home-certificate-list">
        {certificates.map((item)=><article key={item.certificate_code}>
          <div><b>{item.course_title || 'Capacitación Aula EI'}</b><span>Código: {item.certificate_code}</span><small>{new Date(item.issued_at).toLocaleDateString('es-CO')} · {item.score}%</small></div>
          <button onClick={() => window.open(appUrl('/certificate/' + encodeURIComponent(item.certificate_code)), '_blank', 'noopener,noreferrer')}><Trophy size={16}/> Abrir certificado</button>
        </article>)}
      </div> : <div className="home-empty compact"><Trophy size={28}/><h3>Aún no tienes certificados</h3><p>Aprueba una capacitación con la nota mínima para generarlo automáticamente.</p></div>}
  </main>
}

function HomeCourseCard({ item }) {
  const [cover, setCover] = useState(null)
  const [coverReady, setCoverReady] = useState(false)
  useEffect(() => {
    let alive = true
    setCover(null)
    setCoverReady(false)
    if (!item.course.cover_path) return () => { alive = false }
    signedAsset(item.course.cover_path).then((url)=>alive&&setCover(url)).catch(()=>alive&&setCover(null))
    return () => { alive = false }
  }, [item.course.cover_path])

  return <button className="home-course-card" onClick={() => openLearnerCourse(item.course.id)}>
    <div className={'home-course-cover ' + (coverReady ? 'is-ready' : '')}>
      {item.course.cover_path && !coverReady && <div className="home-cover-loading"><BookOpen size={34}/><i /></div>}
      {(!item.course.cover_path || (coverReady && !cover)) && <div className="home-cover-fallback"><BookOpen size={38}/></div>}
      {cover && <img src={cover} alt={item.course.title} loading="lazy" onLoad={() => setCoverReady(true)} onError={() => { setCover(null); setCoverReady(true) }} />}
      <span>{item.course.status}</span>
    </div>
    <div className="home-course-body">
      <h3>{item.course.title}</h3>
      <p>{item.course.description || 'Capacitación Aula EI.'}</p>
      <footer><span>Examen: {item.course.passing_score || 80}%</span><span>{item.due_at ? new Date(item.due_at).toLocaleDateString('es-CO') : 'Sin vencimiento'}</span></footer>
    </div>
    <span className="home-course-cta"><PlayCircle size={16}/> Abrir</span>
  </button>
}
