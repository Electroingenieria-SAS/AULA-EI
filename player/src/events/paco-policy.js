// Admin-only pilot by default; enable for collaborators explicitly at build time.
export function canAccessPacoEvent(profile) {
  return Boolean(profile?.id && (import.meta.env.VITE_PACO_EVENT_ENABLED === 'true' || ['admin', 'super_admin'].includes(String(profile.role || ''))))
}
