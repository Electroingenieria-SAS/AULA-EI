import { canAccessPacoEvent } from './paco-policy.js'
export function usePacoAccess(profile, sessionUser) {
  return { allowed: Boolean(sessionUser?.id && profile?.id === sessionUser.id && canAccessPacoEvent(profile)), pending: Boolean(sessionUser?.id && !profile) }
}
