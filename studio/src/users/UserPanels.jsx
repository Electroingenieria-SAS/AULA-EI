import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check, ChevronRight, Copy, KeyRound, Loader2, ShieldCheck, Trash2, TriangleAlert, UserPlus, X,
} from 'lucide-react'
import { ROLE_LABELS } from '../shared.js'
import { ROLE_OPTIONS, formatDate, initials } from './user-utils.js'

export function MetricButton({ label, value, icon: Icon, active, onClick }) {
  return <button className={'user-metric-card ' + (active ? 'active' : '')} onClick={onClick}>
    <span><Icon size={18} /></span><div><strong>{value}</strong><small>{label}</small></div>
  </button>
}

export function RoleBadge({ role }) {
  return <span className={'user-role-badge role-' + role}><ShieldCheck size={13} />{ROLE_LABELS[role] || role}</span>
}

export function CreateUserModal({ form, setForm, allowedRoles, jobPositions = [], onCreatePosition, busy, generatedPassword, onSubmit, onClose }) {
  const [newPosition, setNewPosition] = useState('')
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <section className="user-create-modal">
      <header><div><span className="eyebrow">Nuevo usuario</span><h2>Crear acceso a Aula EI</h2><p>La cuenta quedará obligada a cambiar la contraseña temporal en su primer ingreso.</p></div><button className="icon-button" onClick={onClose} disabled={busy}><X size={18} /></button></header>
      {!generatedPassword ? <form className="user-create-form" onSubmit={onSubmit}>
        <div className="form-grid">
          <label className="wide">Nombre completo<input autoFocus value={form.full_name} onChange={(event) => setForm({ ...form, full_name: event.target.value })} required /></label>
          <label className="wide">Correo electrónico<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
          <label className="wide">Contraseña temporal<input type="text" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder="Déjala vacía para generarla automáticamente" /><small className="helper-text"><KeyRound size={12} /> Debe cumplir la política de seguridad del servidor si la escribes manualmente.</small></label>
          <label className="wide">Cargo al que se incorpora *
            <select required value={form.job_position_id || ''} onChange={(event) => setForm({ ...form, job_position_id: event.target.value })}>
              <option value="">Selecciona el cargo del colaborador</option>
              {jobPositions.map((job) => <option key={job.id} value={job.id}>{job.name}</option>)}
            </select>
            <small className="helper-text">Organiza los indicadores y vincula las rutas de formación configuradas para ese cargo. Si todavía no existe una ruta, la capacitación se asigna desde el panel de formación.</small>
          </label>
          <label className="wide">¿No aparece el cargo?
            <div className="user-new-position-row">
              <input value={newPosition} maxLength={120} onChange={(event) => setNewPosition(event.target.value)} placeholder="Nombre del nuevo cargo" />
              <button type="button" className="secondary-button compact" disabled={busy || newPosition.trim().length < 3} onClick={async () => { if (await onCreatePosition?.(newPosition)) setNewPosition('') }}>Agregar cargo</button>
            </div>
          </label>
          <label className="wide">Rol inicial<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>{allowedRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></label>
        </div>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancelar</button><button className="primary-button" disabled={busy}>{busy ? <Loader2 className="spin" size={17} /> : <UserPlus size={17} />} {busy ? 'Creando…' : 'Crear usuario'}</button></div>
      </form> : <div className="created-user-success">
        <span className="success-icon"><Check size={24} /></span>
        <h3>Usuario creado correctamente</h3>
        <p>Comparte esta contraseña temporal por un canal seguro. El sistema solicitará cambiarla en el primer ingreso.</p>
        <div className="temporary-password-card"><strong>{generatedPassword}</strong><button className="secondary-button compact" onClick={() => navigator.clipboard?.writeText(generatedPassword)}><Copy size={15} /> Copiar</button></div>
        <button className="primary-button" onClick={onClose}>Cerrar</button>
      </div>}
    </section>
  </div>
}

export function ResetPasswordModal({ person, password, autoCopy, onClose }) {
  const [copyState, setCopyState] = useState(autoCopy ? 'pending' : 'manual')
  const manualAttempt = React.useRef(false)
  React.useEffect(() => {
    let active = true
    if (autoCopy) Promise.resolve(autoCopy).then(
      (success) => { if (active && !manualAttempt.current) setCopyState(success ? 'copied' : 'manual') },
      () => { if (active && !manualAttempt.current) setCopyState('manual') },
    )
    return () => { active = false }
  }, [autoCopy])
  const passwordRef = React.useRef(null)
  const closeRef = React.useRef(null)
  React.useEffect(() => {
    const previousFocus = document.activeElement
    closeRef.current?.focus()
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [])

  const copyPassword = async () => {
    manualAttempt.current = true
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(password)
      setCopyState('copied')
    } catch {
      const selection = window.getSelection()
      if (selection && passwordRef.current) {
        const range = document.createRange()
        range.selectNodeContents(passwordRef.current)
        selection.removeAllRanges()
        selection.addRange(range)
      }
      setCopyState('manual')
    }
  }

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 1000, boxSizing: 'border-box', padding: 'max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))', overflowY: 'auto' }}>
      <section className="user-create-modal" role="dialog" aria-modal="true" aria-labelledby="reset-password-heading" style={{ width: '100%', maxWidth: 480, minWidth: 0, maxHeight: 'min(calc(100vh - 80px), calc(100dvh - 80px))', boxSizing: 'border-box', overscrollBehavior: 'contain' }} onKeyDown={(event) => {
        if (event.key === 'Tab') {
          const buttons = Array.from(event.currentTarget.querySelectorAll('button:not(:disabled)'))
          const first = buttons[0], last = buttons[buttons.length - 1]
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
        }
      }}>
        <header style={{ padding: 16 }}>
          <div style={{ minWidth: 0 }}>
            <span className="eyebrow">Acceso restablecido</span>
            <h2 id="reset-password-heading" style={{ overflowWrap: 'anywhere' }}>Contraseña temporal de {person.name}</h2>
            <p>Entrégala por un canal seguro. Aula EI solicitará una nueva contraseña en el siguiente ingreso.</p>
          </div>
        </header>
        <div className="created-user-success" style={{ padding: 16, minWidth: 0 }}>
          <span className="success-icon"><KeyRound size={24} /></span>
          <h3>Restablecimiento completado</h3>
          <p>La contraseña solo se muestra ahora. Comprueba que se haya copiado antes de cerrar.</p>
          <div className="temporary-password-card" style={{ flexDirection: 'column', alignItems: 'stretch', minWidth: 0, boxSizing: 'border-box', gap: 12 }}>
            <strong ref={passwordRef} style={{ fontSize: '1rem', lineHeight: 1.5, overflowWrap: 'anywhere', userSelect: 'text', WebkitUserSelect: 'text', color: '#173b69', minWidth: 0 }}>{password}</strong>
            <button type="button" className="secondary-button" style={{ width: '100%', minHeight: 44, justifyContent: 'center' }} onClick={copyPassword}>{copyState === 'copied' ? <Check size={16} /> : <Copy size={16} />} {copyState === 'copied' ? 'Copiada' : 'Copiar contraseña'}</button>
          </div>
          <p role="status" aria-live="polite">{copyState === 'manual' ? 'El navegador no permitió la copia automática. Pulsa Copiar contraseña o mantén presionada la clave para copiarla.' : copyState === 'copied' ? 'Contraseña copiada al portapapeles. Ya puedes pegarla.' : 'Copiando automáticamente al portapapeles…'}</p>
          <button ref={closeRef} type="button" className="primary-button" style={{ minHeight: 44, width: '100%', justifyContent: 'center' }} onClick={onClose}>Cerrar</button>
        </div>
      </section>
    </div>,
    document.body
  )
}


export function DeleteUserModal({ person, preview, checking, busy, error, onClose, onRetry, onConfirm }) {
  const [confirmationEmail, setConfirmationEmail] = useState('')
  const [confirmationText, setConfirmationText] = useState('')
  const [justification, setJustification] = useState('')
  const canDelete = preview?.can_delete === true
  const validReason = justification.trim().length >= 15 && justification.trim().length <= 1000
  const confirmed = canDelete && validReason
    && confirmationEmail.trim().toLowerCase() === String(person.email || '').trim().toLowerCase()
    && confirmationText === 'ELIMINAR'

  return <div className="modal-backdrop user-delete-backdrop">
    <section className="user-create-modal user-delete-modal" role="dialog" aria-modal="true" aria-labelledby="user-delete-title">
      <header>
        <div><span className="eyebrow">Administración de usuarios</span><h2 id="user-delete-title">Eliminar usuario</h2>
          <p>Cuenta: <strong>{person.name}</strong> · {person.email}</p></div>
        <button type="button" className="icon-button" onClick={onClose} disabled={busy} aria-label="Cerrar"><X size={18} /></button>
      </header>
      <div className="user-delete-content">
        {checking ? <p className="user-delete-checking"><Loader2 className="spin" size={18} /> Revisando los registros relacionados…</p>
          : preview && !canDelete ? <div className="user-delete-warning" role="alert">
            <ShieldCheck size={22} /><div><strong>Eliminación no autorizada</strong>
              <p>No está permitido eliminar cuentas de administradores ni superadministradores.</p></div>
          </div> : canDelete ? <>
            <div className="user-delete-warning" role="alert"><TriangleAlert size={22} /><div>
              <strong>Eliminación definitiva, incluso con historial</strong>
              <p>La cuenta dejará de existir en Aula EI. Se eliminarán la cuenta, sus matrículas, avances, evaluaciones y certificados. Las aceptaciones legales se conservarán íntegramente como evidencia histórica, junto con la auditoría y los cursos compartidos. Esta acción no se puede deshacer.</p>
            </div></div>
            {(preview.blockers || []).length > 0 && <>
              <p className="user-delete-impact-title">Registros relacionados identificados</p>
              <ul className="user-delete-blockers">{preview.blockers.map((item, index) =>
                <li key={index}>{item.label}: <strong>{item.count}</strong></li>)}</ul>
            </>}
            <form id="user-delete-confirm-form" onSubmit={(event) => { event.preventDefault(); if (confirmed && !busy) onConfirm(justification.trim()) }}>
              <label htmlFor="delete-user-justification">Justificación obligatoria de la eliminación
                <textarea
                  id="delete-user-justification"
                  aria-describedby="delete-justification-help"
                  autoFocus
                  value={justification}
                  onChange={(event) => setJustification(event.target.value)}
                  minLength={15}
                  maxLength={1000}
                  rows={3}
                  required
                  disabled={busy}
                  placeholder="Describe por qué se elimina esta cuenta (por ejemplo, registro creado por error o duplicado)."
                />
                <small id="delete-justification-help" className="helper-text">Mínimo 15 caracteres. {justification.trim().length}/1000. Se registrarán el motivo, el administrador responsable y el impacto en auditoría.</small>
              </label>
              <label>Escribe el correo del usuario para confirmar
                <input autoComplete="off" spellCheck={false} value={confirmationEmail} onChange={(event) => setConfirmationEmail(event.target.value)} placeholder={person.email || 'Correo electrónico'} disabled={busy} required />
              </label>
              <label>Escribe <strong>ELIMINAR</strong>
                <input autoComplete="off" spellCheck={false} value={confirmationText} onChange={(event) => setConfirmationText(event.target.value)} placeholder="ELIMINAR" disabled={busy} required />
              </label>
            </form>
          </> : null}
        {error && <p className="user-delete-error" role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="secondary-button" onClick={onClose} disabled={busy}>Cancelar</button>
          {!checking && !canDelete && <button type="button" className="secondary-button" onClick={onRetry} disabled={busy}><ShieldCheck size={16} /> Reintentar validación</button>}
          {canDelete && <button form="user-delete-confirm-form" type="submit" className="danger-button" disabled={!confirmed || busy}>
            {busy ? <Loader2 className="spin" size={16} /> : <Trash2 size={16} />}
            {busy ? 'Eliminando…' : 'Eliminar definitivamente'}
          </button>}
        </div>
      </div>
    </section>
  </div>
}

export function UserDetailDrawer({ person, profile, canManage, canDelete, canChangeRole, allowedRoles = ROLE_OPTIONS, positions = [], canChangePosition = false, onPosition, working, resetDisabled = false, resetTitle = 'Restablecer contraseña', onClose, onToggle, onReset, onDelete, onRole }) {
  return <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <aside className="user-detail-drawer">
      <header><div><span className="eyebrow">Detalle del usuario</span><h2>{person.name}</h2></div><button className="icon-button" onClick={onClose}><X size={18} /></button></header>

      <div className="detail-profile-card">
        <span className="detail-avatar">{initials(person.name)}</span>
        <div><strong>{person.name}</strong><span>{person.email}</span><div><RoleBadge role={person.role} /><span className={'user-status-pill ' + (person.is_active === false ? 'inactive' : 'active')}>{person.is_active === false ? 'Inactivo' : 'Activo'}</span></div></div>
      </div>

      <div className="detail-stats-grid">
        <article><strong>{person.stats.total}</strong><span>Matrículas</span></article>
        <article><strong>{person.stats.active}</strong><span>Activas</span></article>
        <article><strong>{person.stats.completed}</strong><span>Completadas</span></article>
      </div>

      <section className="detail-section">
        <h3>Cuenta</h3>
        <dl><div><dt>Creada</dt><dd>{formatDate(person.created_at)}</dd></div><div><dt>Estado</dt><dd>{person.is_active === false ? 'Inactivo' : 'Activo'}</dd></div><div><dt>Rol</dt><dd>{ROLE_LABELS[person.role] || person.role}</dd></div><div><dt>Cargo</dt><dd>{person.position_label || 'Sin asignar'}</dd></div></dl>
        {!person.onboarding_methodology_started_at && <small className="helper-text">{person.job_position_id ? 'Cargo incorporado desde matriz histórica: matrículas, certificados y notas originales conservados.' : 'Registro histórico pendiente de cotejo con la matriz; no se modifican matrículas ni certificados.'}</small>}
      </section>

      {person.stats.recent.length > 0 && <section className="detail-section">
        <h3>Formación reciente</h3>
        <div className="detail-training-list">{person.stats.recent.slice(0, 6).map((item) => <article key={item.id}><div><strong>{item.course?.title || 'Capacitación'}</strong><small>{item.status === 'completed' ? 'Completada' : item.status === 'in_progress' ? 'En progreso' : item.status === 'expired' ? 'Vencida' : item.status === 'cancelled' ? 'Cancelada' : 'Asignada'}</small></div><ChevronRight size={15} /></article>)}</div>
      </section>}

      {(canChangeRole || canManage || canChangePosition) && <section className="detail-section detail-actions-section">
        <h3>Administración</h3>
        {canChangeRole && person.id !== profile.id && <label>Rol<select value={person.role} onChange={(event) => onRole(event.target.value)}>{allowedRoles.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></label>}
        {canChangePosition && person.is_active !== false && <label>Cargo para la formación
          <select value={person.job_position_id || ''} disabled={working} onChange={(event) => onPosition?.(event.target.value)}>
            <option value="">Sin asignar</option>
            {positions.map((job) => <option key={job.id} value={job.id}>{job.name}</option>)}
          </select>
        </label>}
        {canManage && person.is_active !== false && <button className="secondary-button" disabled={working || resetDisabled} title={resetTitle} onClick={onReset}><KeyRound size={16} /> Restablecer contraseña</button>}
        {canManage && <button className={person.is_active === false ? 'primary-button' : 'danger-button'} disabled={working} onClick={onToggle}>{working && <Loader2 className="spin" size={16} />}{person.is_active === false ? 'Reactivar usuario' : 'Desactivar usuario'}</button>}
        {canDelete && <button type="button" className="danger-button user-delete-action" disabled={working} onClick={onDelete}><Trash2 size={16} /> Eliminar usuario</button>}
      </section>}
    </aside>
  </div>
}
