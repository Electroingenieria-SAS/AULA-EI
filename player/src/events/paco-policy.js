// The official end-of-year campaign is available to every authenticated profile.
export const PACO_REVIEWER_ID = '83d6ddc6-efe9-4581-86fa-24f8bd7603ba'
export function canAccessPacoEvent(profile) { return Boolean(profile?.id) }
export function isPacoFinalReviewer(profile, sessionUser) {
  return Boolean(sessionUser?.id === PACO_REVIEWER_ID && profile?.id === PACO_REVIEWER_ID && profile.role === 'super_admin')
}
