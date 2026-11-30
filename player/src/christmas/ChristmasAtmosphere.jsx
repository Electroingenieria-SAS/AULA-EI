import React, { useEffect, useRef } from 'react'
import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from './christmas-date.js'

const SNOW_ROUTES = new Set(['home', 'catalog', 'development', 'plan', 'coach'])
const SPOTS = [7, 16, 29, 42, 54, 65, 73, 86, 94]
const SEASONAL_CORNER_PATH = 'christmas/2026/Decoracion/adorno-esquina-navidad.webp'

export function SeasonalCorner({ discreet = false }) {
  if (!isChristmasSeason()) return null
  return <img className={'aula-xmas-seasonal-corner' + (discreet ? ' is-discreet' : '')}
    src={assetUrl(SEASONAL_CORNER_PATH)} alt="" aria-hidden="true"
    width={900} height={675} loading="lazy" decoding="async"/>
}

export function BannerSnow({ subtle = false }) {
  if (!isChristmasSeason()) return null
  return <span className={'aula-xmas-banner-flakes' + (subtle ? ' is-subtle' : '')} aria-hidden="true">
    {SPOTS.map((left, index) => <i key={left}
      style={{
        '--aula-flake-left': left + '%',
        '--aula-flake-top': (5 + index * 13) % 84 + '%',
        '--aula-flake-delay': -index * .83 + 's',
        '--aula-flake-size': (index % 3 + 1) * 2 + 'px',
      }} />)}
  </span>
}

export function ChristmasSnowLayer({ route, suppressed = false }) {
  const ref = useRef(null)
  const active = isChristmasSeason() && SNOW_ROUTES.has(route) && !suppressed

  useEffect(() => {
    if (!active) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    if (connection?.saveData || /(?:^|-)2g/.test(String(connection?.effectiveType || ''))) return

    const canvas = ref.current
    if (!canvas) return
    const context = canvas.getContext('2d', { alpha: true })
    if (!context) return

    let activeFrame = 0
    let width = 0
    let height = 0
    let dpr = 1
    let lastFrame = 0
    const mouse = { x: -1000, y: -1000, strength: 1 }
    const maxSnow = window.innerWidth <= 900 ? 13 : 33
    const flakes = Array.from({ length: maxSnow }, (_, index) => ({
      x: (index * 211.31) % Math.max(window.innerWidth, 1),
      y: (index * 197.21) % Math.max(window.innerHeight, 1),
      size: 1 + (index % 4) * .63,
      speed: 5.5 + (index % 7) * 2.1,
      drift: ((index % 5) - 2) * .18,
      phase: index * .51,
      pushX: 0,
      pushY: 0,
    }))

    const resize = () => {
      width = Math.max(1, window.innerWidth)
      height = Math.max(1, window.innerHeight)
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const track = (event) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
      mouse.x = event.clientX
      mouse.y = event.clientY
    }
    const leave = () => { mouse.x = -1000; mouse.y = -1000 }
    const burst = (event) => {
      if (event.target?.closest?.('button,a,input,select,textarea,[role="button"],[role="dialog"]')) return
      mouse.x = event.clientX
      mouse.y = event.clientY
      mouse.strength = 2.5
    }

    const paint = (time) => {
      if (document.visibilityState === 'hidden') { activeFrame = 0; return }
      const dt = lastFrame ? Math.min((time - lastFrame) / 1000, .075) : .033
      if (lastFrame && time - lastFrame < 33) {
        activeFrame = window.requestAnimationFrame(paint)
        return
      }
      lastFrame = time
      context.clearRect(0, 0, width, height)

      for (const flake of flakes) {
        flake.y += flake.speed * dt
        flake.x += flake.drift * dt
        if (flake.y > height + 9) {
          flake.y = -8
          flake.x = (flake.x + 83) % width
        }
        if (flake.x > width + 7) flake.x = -7
        if (flake.x < -8) flake.x = width + 6

        const dx = flake.x + flake.pushX - mouse.x
        const dy = flake.y + flake.pushY - mouse.y
        const distance = Math.hypot(dx, dy)
        if (distance < 96 && distance > 1) {
          const motion = ((96 - distance) / 96) * 24 * mouse.strength * dt
          flake.pushX += (dx / distance) * motion
          flake.pushY += (dy / distance) * motion
        }
        flake.pushX *= Math.pow(.90, dt * 30)
        flake.pushY *= Math.pow(.90, dt * 30)
        const x = flake.x + flake.pushX + Math.sin(time / 2500 + flake.phase) * 2
        const y = flake.y + flake.pushY
        context.beginPath()
        context.arc(x, y, flake.size, 0, Math.PI * 2)
        context.fillStyle = 'rgba(92,139,174,0.22)'
        context.fill()
      }
      mouse.strength += (1 - mouse.strength) * Math.min(dt * 3, 1)
      activeFrame = window.requestAnimationFrame(paint)
    }

    const visibility = () => {
      if (document.visibilityState === 'visible' && !activeFrame) {
        lastFrame = 0
        activeFrame = window.requestAnimationFrame(paint)
      }
    }
    resize()
    activeFrame = window.requestAnimationFrame(paint)
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', track, { passive: true })
    window.addEventListener('pointerdown', burst, { passive: true })
    window.addEventListener('blur', leave)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.cancelAnimationFrame(activeFrame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', track)
      window.removeEventListener('pointerdown', burst)
      window.removeEventListener('blur', leave)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [active])

  if (!active) return null
  return <canvas className="aula-xmas-snow-canvas" ref={ref} aria-hidden="true"/>
}
