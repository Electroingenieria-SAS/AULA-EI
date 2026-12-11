// Admin-only pilot by default; enable for collaborators explicitly at build time.
export function canAccessPacoEvent(profile) {
  return Boolean(profile?.id && (import.meta.env.VITE_PACO_EVENT_ENABLED === 'true' || ['admin', 'super_admin'].includes(String(profile.role || ''))))
}

// Local visual preview only: not permission to read or write data for another account.
export function isPacoFinalReviewer(profile, sessionUser) {
  const name=String(profile?.full_name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase()
  return Boolean(sessionUser?.id && profile?.id===sessionUser.id && profile.role==='super_admin' && name==='juan esteban perez')
}
