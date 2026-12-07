// Native fullscreen requires the original click; a viewport-sized route is the fallback.
let requested = false
let pending = null
export function openPacoFullscreen() {
  if (document.fullscreenElement || !document.documentElement.requestFullscreen) return
  requested = true
  try {
    pending = Promise.resolve(document.documentElement.requestFullscreen()).catch(() => { requested = false })
  } catch { requested = false }
}
export async function closePacoFullscreen() {
  await pending
  if (requested && document.fullscreenElement === document.documentElement) {
    try { await document.exitFullscreen() } catch { /* viewport fallback remains usable */ }
  }
  requested = false
  pending = null
}
