import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { createSnowBurst } from './snow-motion.js'

/**
 * Foreground-only click celebration. Kept separate from the background snow:
 * any button, card or modal can receive pointer events normally, while the
 * small burst is painted above the UI in a pointer-transparent body portal.
 * No permanent animation loop; rAF runs only while a burst is alive.
 */
export default function ChristmasClickBursts({ enabled = false }) {
  const overlayRef = useRef(null)

  useEffect(() => {
    if (!enabled) return undefined
    const canvas = overlayRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return undefined

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    const saveData = Boolean(connection?.saveData || /(?:^|-)2g/.test(String(connection?.effectiveType || '')))
    const particles = []
    const ripples = []
    let frame = 0
    let prior = 0
    let sequence = 0
    let width = 1
    let height = 1

    const resize = () => {
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const clear = () => {
      if (frame) window.cancelAnimationFrame(frame)
      frame = 0
      prior = 0
      particles.length = 0
      ripples.length = 0
      ctx.clearRect(0, 0, width, height)
    }

    const draw = (now) => {
      frame = 0
      if (document.visibilityState !== 'visible' || reduced.matches || saveData) {
        clear()
        return
      }
      const dt = prior ? Math.min((now - prior) / 1000, .05) : .016
      prior = now
      ctx.clearRect(0, 0, width, height)

      for (let i = ripples.length - 1; i >= 0; i--) {
        const ring = ripples[i]
        ring.life -= dt
        if (ring.life <= 0) { ripples.splice(i, 1); continue }
        const progress = 1 - ring.life / ring.maxLife
        const radius = 4 + progress * 37
        ctx.save()
        ctx.globalAlpha = (1 - progress) * .85
        ctx.beginPath()
        ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2)
        ctx.strokeStyle = ring.gold ? '#ffca46' : '#33ccf6'
        ctx.lineWidth = 1.7 * (1 - progress) + .45
        ctx.shadowColor = ctx.strokeStyle
        ctx.shadowBlur = 10
        ctx.stroke()
        ctx.restore()
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]
        p.life -= dt
        if (p.life <= 0) { particles.splice(i, 1); continue }
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 80 * dt
        p.vx *= Math.exp(-1.2 * dt)
        const alpha = Math.min(1, p.life / p.maxLife * 1.5)
        ctx.save()
        ctx.globalAlpha = alpha
        ctx.translate(p.x, p.y)
        ctx.fillStyle = p.gold ? '#ffc247' : p.cool ? '#2dcaff' : '#fffdfa'
        ctx.strokeStyle = p.gold ? '#ffda6d' : '#81e5ff'
        ctx.shadowColor = ctx.fillStyle
        ctx.shadowBlur = p.gold ? 7 : 5
        ctx.beginPath()
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(-p.radius * 2, 0)
        ctx.lineTo(p.radius * 2, 0)
        ctx.moveTo(0, -p.radius * 2)
        ctx.lineTo(0, p.radius * 2)
        ctx.lineWidth = .8
        ctx.stroke()
        ctx.restore()
      }

      if (ripples.length || particles.length) frame = window.requestAnimationFrame(draw)
      else prior = 0
    }

    const onPointerDown = (event) => {
      if (event.button !== 0 || event.isPrimary === false ||
          reduced.matches || saveData || document.visibilityState !== 'visible') return
      // Window capture sees clicks even when a control stops bubbling.
      // The portal never handles hit-testing, so the original click proceeds.
      const x = Math.max(0, Math.min(width, event.clientX))
      const y = Math.max(0, Math.min(height, event.clientY))
      const group = createSnowBurst(x, y, sequence++, 12)
      group.forEach((p, i) => { p.cool = i % 3 === 1 })
      particles.push(...group)
      if (particles.length > 72) particles.splice(0, particles.length - 72)
      ripples.push({ x, y, gold: sequence % 2 === 0, life: .48, maxLife: .48 })
      if (ripples.length > 5) ripples.splice(0, ripples.length - 5)
      if (!frame) frame = window.requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true })
    document.addEventListener('visibilitychange', clear)
    reduced.addEventListener?.('change', clear)

    return () => {
      clear()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('visibilitychange', clear)
      reduced.removeEventListener?.('change', clear)
    }
  }, [enabled])

  if (!enabled || typeof document === 'undefined') return null
  return createPortal(
    <canvas ref={overlayRef} className="aula-xmas-click-burst-overlay"
      aria-hidden="true" role="presentation" />,
    document.body,
  )
}
