// V30: production resumes isolated local profile progress; explicit QA still uses test mode.
export const PACO_TEST_MODE = false
const MISSIONS = ['library', 'workshop', 'office']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const empty = () => ({ available: true, started: false, practice: false, completed: 0, claimed: 0, rank: null })
const validTime = value => Number.isFinite(value) && value >= 0

// This is a browser-only presentation of V10 data, not official event scoring.
export function readPacoProgress(userId, storage, testMode = PACO_TEST_MODE) {
  if (!UUID.test(String(userId || ''))) return { ...empty(), available: false }
  if (testMode) return { ...empty(), practice: true }
  try {
    const source = storage || globalThis.localStorage
    const prefix = 'aula-ei:event:paco:v10:' + userId.toLowerCase() + ':'
    const raw = source.getItem(prefix + 'save')
    if (!raw) return empty()
    const snapshot = JSON.parse(raw)
    const run = snapshot?.run
    if (snapshot?.v !== 1 || typeof run?.id !== 'string' || !MISSIONS.every(id => run.missions?.[id])) return { ...empty(), available: false }
    const completed = MISSIONS.filter(id => {
      const m = run.missions[id]
      return validTime(m.start) && validTime(m.end) && m.end >= m.start
    })
    const claimed = completed.filter(id => run.missions[id].claimed === true).length + Number(completed.length === 3 && run.grandClaimed === true)
    let rank = null
    try {
      const rows = JSON.parse(source.getItem(prefix + 'ranking') || '[]')
      if (Array.isArray(rows) && !run.practice && completed.length === 3) {
        const ordered = rows.filter(r => r && typeof r.id === 'string' && typeof r.name === 'string' && typeof r.date === 'string' && validTime(r.ms)).sort((a,b) => a.ms-b.ms || a.date.localeCompare(b.date)).slice(0,100)
        const index = ordered.findIndex(r => r.id === run.id)
        if (index >= 0) rank = index + 1
      }
    } catch { /* A damaged ranking must not hide valid mission progress. */ }
    return { available: true, started: validTime(run.started) || completed.length > 0, practice: run.practice === true, completed: completed.length, claimed, rank }
  } catch {
    return { ...empty(), available: false }
  }
}

