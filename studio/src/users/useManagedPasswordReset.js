import { useEffect, useRef, useState } from 'react'
import { getError, supabase } from '../shared.js'
import { getManagedFunctionDetails } from './user-utils.js'

/**
 * Isolate credential reset state from the large user-directory UI. The
 * server remains authoritative for rate limits, RBAC and MFA.
 */
export function useManagedPasswordReset({ profile, canManage, workingId, setWorkingId, setResetResult, setMessage }) {
  const resetPendingRef = useRef(false)
  const cooldownKey = 'aula_ei_reset_password_wait:' + profile.id
  const [resetCooldownUntil, setResetCooldownUntil] = useState(() => {
    try { return Number(window.sessionStorage.getItem(cooldownKey)) || 0 } catch { return 0 }
  })
  const targetCooldownKey = 'aula_ei_reset_password_target_wait:' + profile.id
  const [targetCooldowns, setTargetCooldowns] = useState(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(targetCooldownKey) || '{}')
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
    } catch { return {} }
  })
  const [resetClock, setResetClock] = useState(Date.now())
  useEffect(() => {
    if (resetCooldownUntil <= Date.now() && !Object.values(targetCooldowns).some((value) => Number(value) > Date.now())) return undefined
    const timer = window.setInterval(() => {
      const now = Date.now()
      setResetClock(now)
      if (now >= resetCooldownUntil && !Object.values(targetCooldowns).some((value) => Number(value) > now)) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resetCooldownUntil, targetCooldowns])
  const resetWaitMinutes = Math.ceil(Math.max(0, resetCooldownUntil - resetClock) / 60000)
  const resetBlocked = resetCooldownUntil > resetClock
  const resetLabel = resetBlocked
    ? 'Reintentar restablecimiento en aproximadamente ' + resetWaitMinutes + ' minuto(s).'
    : 'Restablecer contraseña'
  const isResetBlocked = (person) =>
    resetBlocked || Number(targetCooldowns[person?.id] || 0) > resetClock
  const resetLabelFor = (person) => {
    if (resetBlocked) return resetLabel
    const minutes = Math.ceil(Math.max(0, Number(targetCooldowns[person?.id] || 0) - resetClock) / 60000)
    return minutes > 0
      ? 'Esta cuenta tiene un límite temporal. Reintentar en aproximadamente ' + minutes + ' minuto(s).'
      : 'Restablecer contraseña'
  }
  async function resetManagedPassword(person) {
    // Protect before the busy state is rendered to avoid duplicate requests.
    if (resetPendingRef.current || workingId) return
    if (Date.now() < resetCooldownUntil || Date.now() < Number(targetCooldowns[person?.id] || 0)) {
      return setMessage(resetLabelFor(person))
    }
    if (!canManage(person)) return setMessage('Solo puedes restablecer contraseñas de usuarios con un nivel inferior al tuyo.')
    if (person.is_active === false) return setMessage('Reactiva primero la cuenta antes de restablecer su contraseña.')
    if (!window.confirm('¿Restablecer la contraseña de ' + person.name + '? Se generará una contraseña temporal, se intentará copiar automáticamente al portapapeles y deberá cambiarla en el siguiente ingreso.')) return

    resetPendingRef.current = true
    setWorkingId(person.id)
    setResetResult(null)
    // Reserve clipboard access synchronously in the confirmed click gesture.
    // Safari requires the write to start before the asynchronous network call.
    let resolveClipboard, rejectClipboard
    let reservedCopy = null
    if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
      const clipboardValue = new Promise((resolve, reject) => {
        resolveClipboard = resolve
        rejectClipboard = reject
      })
      // Handle cancellation even if the browser never consumes the item.
      clipboardValue.catch(() => {})
      try {
        reservedCopy = Promise.resolve(navigator.clipboard.write([
          new ClipboardItem({ 'text/plain': clipboardValue }),
        ])).then(() => true, () => false)
      } catch { /* older browser: try writeText after the response */ }
    }
    try {
      const { data, error } = await supabase.functions.invoke('reset-managed-user-password', {
        body: { user_id: person.id },
      })
      if (error) {
        const detail = await getManagedFunctionDetails(error, data, 'No fue posible restablecer la contraseña.')
        if (detail.status === 429 || detail.code === 'RATE_LIMITED') {
          const retryUntil = Date.now() + (detail.retryAfterSeconds || 900) * 1000
          setResetClock(Date.now())
          if (detail.scope === 'target') {
            const updated = { ...targetCooldowns, [person.id]: retryUntil }
            setTargetCooldowns(updated)
            try { window.sessionStorage.setItem(targetCooldownKey, JSON.stringify(updated)) } catch { /* optional */ }
          } else {
            setResetCooldownUntil(retryUntil)
            try { window.sessionStorage.setItem(cooldownKey, String(retryUntil)) } catch { /* optional */ }
          }
        }
        throw new Error(detail.message)
      }
      if (data?.ok === false) throw new Error(String(data.error || 'No fue posible restablecer la contraseña.'))
      const temporaryPassword = String(data?.temporary_password || '')
      if (!temporaryPassword) throw new Error('No se recibió confirmación completa. Consulta el registro antes de reintentar.')
      resolveClipboard?.(new Blob([temporaryPassword], { type: 'text/plain' }))
      const autoCopy = (async () => {
        if (reservedCopy && await reservedCopy) return true
        try {
          if (!navigator.clipboard?.writeText) return false
          await navigator.clipboard.writeText(temporaryPassword)
          return true
        } catch { return false }
      })()
      // Show the password immediately even while the clipboard promise settles.
      setResetResult({ person, password: temporaryPassword, autoCopy })
      setMessage('Contraseña temporal generada para ' + person.name + '.')
    } catch (error) {
      rejectClipboard?.(new Error('Password reset did not complete'))
      setMessage(getError(error, 'No fue posible restablecer la contraseña.'))
    } finally {
      resetPendingRef.current = false
      setWorkingId(null)
    }
  }

  return { resetManagedPassword, resetBlocked, resetLabel, isResetBlocked, resetLabelFor }
}
