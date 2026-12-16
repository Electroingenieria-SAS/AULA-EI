import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, KeyRound } from 'lucide-react'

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


