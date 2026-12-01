import React from 'react'
import { ShieldCheck } from 'lucide-react'
import { assetUrl } from './paths.js'
import { useHolidayPhase } from '../player/src/christmas/useHolidayPhase.js'

export default function AuthVisualShell({
  children,
  title = 'Formación que se siente moderna, clara y segura.',
  description = 'Aula EI reúne capacitaciones, evaluaciones, certificados y rutas de aprendizaje en una experiencia visual pensada para trabajar rápido desde computador o celular.',
  overline = 'Aprendizaje que deja evidencia',
  panelClassName = '',
}) {
  const holidayPhase = useHolidayPhase()
  const seasonalBrand = ['christmas-countdown','christmas-greeting','newyear-countdown','newyear-greeting'].includes(holidayPhase)
  const aulaLogoPath = seasonalBrand ? 'brand/logo-aula-ei-navidad-2026.avif' : 'brand/logo-aula-ei.png'
  return <main
    className="auth-page"
    style={{ '--auth-photo': `url("${assetUrl('brand/fondo.jpg')}")` }}
  >
    <div className="auth-backdrop" aria-hidden="true">
      <span className="auth-orb auth-orb-one" />
      <span className="auth-orb auth-orb-two" />
      <span className="auth-orb auth-orb-three" />
      <span className="auth-grid-glow" />
    </div>

    <section className="auth-hero-clean">
      <div className="auth-brand-row">
        <div className={'auth-brand-card' + (seasonalBrand ? ' is-holiday-logo' : '')}>
          <img src={assetUrl(aulaLogoPath)} alt="Aula EI" width={seasonalBrand ? 240 : 300}
            height={seasonalBrand ? 180 : 124} onError={(event) => {
              if (event.currentTarget.dataset.fallback === '1') return
              event.currentTarget.dataset.fallback = '1'
              event.currentTarget.src = assetUrl('brand/logo-aula-ei.png')
            }} />
        </div>
        <span className="auth-kicker">Academia interna · Electroingeniería</span>
      </div>

      <div className="auth-copy">
        <span className="auth-overline">{overline}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <div className="auth-feature-row" aria-label="Características principales">
        <span><strong>01</strong><small>Rutas y competencias</small></span>
        <span><strong>02</strong><small>Certificación trazable</small></span>
        <span><strong>03</strong><small>Seguridad con RLS + MFA</small></span>
      </div>
      <div className="dev-auth-signature" aria-label="Créditos de desarrollo" style={{
        display:'inline-flex',alignItems:'center',gap:10,alignSelf:'start',maxWidth:'100%',
        marginTop:15,padding:'8px 13px',border:'1px solid rgba(230,242,255,.9)',
        borderRadius:14,background:'rgba(247,251,255,.96)',color:'#174674',
      }}>
        <img src={assetUrl('brand/developer/juan-perez-secondary-blue.webp')} alt=""
          width="34" height="53" style={{ width:34,height:43,objectFit:'contain',flexShrink:0 }}/>
        <span style={{display:'grid',gap:4,minWidth:0}}>
          <strong style={{fontSize:'.74rem',fontWeight:900,lineHeight:1.3}}>Juan E. Pérez</strong>
          <small style={{fontSize:'.66rem',lineHeight:1.4,color:'#547895'}}>Créditos de diseño y desarrollo</small>
        </span>
      </div>
    </section>

    <section className={'auth-panel-clean' + (panelClassName ? ' ' + panelClassName : '')}>
      {children}
    </section>
  </main>
}

export function AuthPanelBrand({ secureLabel = 'Acceso protegido' }) {
  return <div className="auth-panel-brand">
    <img className="company-logo" src={assetUrl('brand/logo-electroingenieria.jpg')} alt="Electroingeniería" />
    <span className="auth-panel-badge"><ShieldCheck size={15} /> {secureLabel}</span>
  </div>
}
