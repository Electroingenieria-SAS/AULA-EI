import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { canAccessPacoEvent } from './paco-policy.js'

// Only the signed-in user's own invitation can be read under RLS.
export function usePacoAccess(profile, sessionUser) {
  const id = sessionUser?.id
  const valid = Boolean(id && profile?.id === id)
  const defaultAllowed = valid && canAccessPacoEvent(profile)
  const [invitation, setInvitation] = useState(null)
  useEffect(() => {
    if (!valid || defaultAllowed) return
    let active = true
    supabase.from('aula_paco_pilot_access').select('user_id').eq('user_id', id).maybeSingle()
      .then(({ data, error }) => {
        if (active) setInvitation({ id, allowed: !error && data?.user_id === id })
      })
      .catch(() => { if (active) setInvitation({ id, allowed: false }) })
    return () => { active = false }
  }, [id, valid, defaultAllowed])
  return {
    allowed: valid && (defaultAllowed || (invitation?.id === id && invitation.allowed === true)),
    pending: valid && !defaultAllowed && invitation?.id !== id,
  }
}
