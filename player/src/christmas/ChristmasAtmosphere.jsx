import React, { useEffect, useRef } from 'react'
import { assetUrl } from '../navigation.js'
import { isChristmasSeason } from './christmas-date.js'
import { advanceSnowflake, createSnowBurst, createSnowflake, snowBudget } from './snow-motion.js'

// Solo vistas informativas. Nunca invadir evaluaciones, formularios, certificados o minijuegos.
const SNOW_ROUTES = new Set(['home', 'catalog', 'development', 'plan', 'coach'])
const SPOTS = [4, 9, 15, 20, 27, 33, 39, 45, 50, 56, 61, 68, 73, 79, 84, 90, 95]
const SEASONAL_CORNER_PATH = 'christmas/2026/Decoracion/adorno-esquina-navidad.webp'
const INTERACTIVE_TARGETS = 'button,a,input,textarea,select,label,summary,[role="button"],[role="dialog"],[contenteditable="true"],[aria-modal="true"],.ei-companion-dock'

export function SeasonalCorner({ discreet = false }) {
  if (!isChristmasSeason()) return null
  return <img className={'aula-xmas-seasonal-corner' + (discreet ? ' is-discreet' : '')}
    src={assetUrl(SEASONAL_CORNER_PATH)} alt="" aria-hidden="true"
    width={900} height={675} loading="lazy" decoding="async"/>
}

export function BannerSnow({ subtle = false }) {
  if (!isChristmasSeason()) return null
  const positions = subtle ? SPOTS.slice(0, 11) : SPOTS
  return <span className={'aula-xmas-banner-flakes' + (subtle ? ' is-subtle' : '')} aria-hidden="true">
    {positions.map((left, index) => <i key={left}
      style={{
        '--aula-flake-left': left + '%',
        '--aula-flake-top': (7 + index * 19) % 90 + '%',
        '--aula-flake-delay': -index * 1.47 + 's',
        '--aula-flake-size': (index % 5 === 0 ? 7 : 2 + (index % 4)) + 'px',
        '--aula-flake-duration': (9 + index % 6 * 1.35) + 's',
      }}/>)}
  </span>
}

function paintFlake(ctx, flake) {
  const size = flake.size
  ctx.save()
  ctx.translate(flake.x, flake.y)
  ctx.globalAlpha = flake.opacity
  if (flake.kind === 'crystal' && size >= 2.8) {
    ctx.rotate(flake.spin)
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let i = 0; i < 3; i++) {
      const angle = i * Math.PI / 3
      const dx = Math.cos(angle) * size * 1.5
      const dy = Math.sin(angle) * size * 1.5
      ctx.moveTo(-dx, -dy)
      ctx.lineTo(dx, dy)
    }
    ctx.strokeStyle = 'rgba(43,100,149,.47)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,.98)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(0, 0, .85, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.arc(0, 0, size + .48, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(54,111,160,.46)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-.22, -.22, size * .70, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,.98)'
    ctx.fill()
  }
  ctx.restore()
}

function paintSpark(ctx, spark) {
  ctx.save()
  ctx.globalAlpha = Math.min(1, spark.life / spark.maxLife) * .8
  ctx.fillStyle = spark.gold ? '#cfb17d' : '#f9ffff'
  ctx.strokeStyle = spark.gold ? '#cfb17d' : '#f9ffff'
  ctx.translate(spark.x, spark.y)
  ctx.beginPath()
  ctx.arc(0, 0, spark.radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-spark.radius * 2.4, 0)
  ctx.lineTo(spark.radius * 2.4, 0)
  ctx.moveTo(0, -spark.radius * 2.4)
  ctx.lineTo(0, spark.radius * 2.4)
  ctx.lineWidth = .65
  ctx.stroke()
  ctx.restore()
}

export function ChristmasSnowLayer({ route, suppressed = false }) {
  const ref = useRef(null)
  const active = isChristmasSeason() && SNOW_ROUTES.has(route) && !suppressed

  useEffect(() => {
    if (!active) return
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection
    const saveData = Boolean(connection?.saveData || /(?:^|-)2g/.test(String(connection?.effectiveType || '')))
    const pointer = { x: -1000, y: -1000, inside: false, vx: 0, vy: 0, strength: 1 }
    const sparks = []
    let width = 1
    let height = 1
    let dpr = 1
    let flakes = []
    let raf = 0
    let previousFrame = 0
    let lastModalCheck = 0
    let modalVisible = false
    let burstIndex = 0
    let lastTrailAt = 0
    const frameDelay = window.innerWidth <= 900 ? 40 : 27

    const resize = () => {
      const nextWidth = Math.max(1, window.innerWidth)
      const nextHeight = Math.max(1, window.innerHeight)
      width = nextWidth
      height = nextHeight
      dpr = Math.min(window.devicePixelRatio || 1, width > 1920 ? 1 : 1.5)
      canvas.width = Math.ceil(width * dpr)
      canvas.height = Math.ceil(height * dpr)
      canvas.style.width = width + 'px'
      canvas.style.height = height + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const limit = snowBudget({
        width,
        reducedMotion: reduced.matches,
        saveData,
        deviceMemory: navigator.deviceMemory ?? 4,
        hardwareConcurrency: navigator.hardwareConcurrency ?? 4,
      })
      flakes = Array.from({ length: limit }, (_, i) => {
        const old = flakes[i]
        if (!old) return createSnowflake(i, width, height)
        old.x = Math.min(Math.max(old.x, 0), width)
        old.y = Math.min(Math.max(old.y, 0), height)
        return old
      })
    }

    const track = (event) => {
      if (!finePointer.matches || !['mouse','pen'].includes(event.pointerType)) return
      pointer.vx = Math.max(-110, Math.min(110, event.clientX - pointer.x))
      pointer.vy = Math.max(-110, Math.min(110, event.clientY - pointer.y))
      if (!pointer.inside) { pointer.vx = 0; pointer.vy = 0 }
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.strength = 1.15
      pointer.inside = true
      // Delicate cursor sparkle on informational views only, never over controls.
      const now = performance.now()
      if (now - lastTrailAt > 165 &&
          event.target?.closest?.('.learner-shell-main') &&
          !event.target?.closest?.(INTERACTIVE_TARGETS) &&
          !document.querySelector('[role="dialog"][aria-modal="true"]')) {
        lastTrailAt = now
        sparks.push({
          x: event.clientX - 9,
          y: event.clientY + 7,
          radius: .9,
          life: .36,
          maxLife: .36,
          vx: -15,
          vy: -19,
          gold: (burstIndex++ % 3) === 0,
        })
        if (sparks.length > 24) sparks.splice(0, sparks.length - 24)
      }
    }
    const leave = () => {
      pointer.inside = false
      pointer.x = -1000
      pointer.y = -1000
      pointer.vx = 0
      pointer.vy = 0
    }
    const burst = (event) => {
      if (!finePointer.matches || event.button !== 0 || !['mouse','pen'].includes(event.pointerType)) return
      if (event.target?.closest?.(INTERACTIVE_TARGETS)) return
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      if (!event.target?.closest?.('.learner-shell-main')) return
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.inside = true
      pointer.strength = 2.4
      sparks.push(...createSnowBurst(pointer.x, pointer.y, burstIndex++))
      if (sparks.length > 30) sparks.splice(0, sparks.length - 30)
    }

    const draw = (time) => {
      raf = 0
      if (document.visibilityState !== 'visible' || reduced.matches || saveData) return
      if (previousFrame && time - previousFrame < frameDelay) {
        raf = window.requestAnimationFrame(draw)
        return
      }
      const dt = previousFrame ? Math.min((time - previousFrame) / 1000, .052) : .025
      previousFrame = time
      ctx.clearRect(0, 0, width, height)
      if (time - lastModalCheck >= 850) {
        lastModalCheck = time
        modalVisible = Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'))
      }
      if (!modalVisible) {
        for (const flake of flakes) {
          advanceSnowflake(flake, dt, time, width, height, pointer)
          paintFlake(ctx, flake)
        }
        for (let i = sparks.length - 1; i >= 0; i--) {
          const spark = sparks[i]
          spark.x += spark.vx * dt
          spark.y += spark.vy * dt
          spark.vy += 90 * dt
          spark.vx *= Math.exp(-1.4 * dt)
          spark.life -= dt
          if (spark.life <= 0) sparks.splice(i, 1)
          else paintSpark(ctx, spark)
        }
      }
      pointer.vx *= Math.exp(-6 * dt)
      pointer.vy *= Math.exp(-6 * dt)
      pointer.strength += (1 - pointer.strength) * Math.min(1, dt * 2.6)
      raf = window.requestAnimationFrame(draw)
    }

    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf)
      raf = 0
      previousFrame = 0
      ctx.clearRect(0, 0, width, height)
    }
    const resume = () => {
      if (reduced.matches || saveData || document.visibilityState !== 'visible') { stop(); return }
      if (!raf) raf = window.requestAnimationFrame(draw)
    }
    const mediaChange = () => { resize(); if (reduced.matches) stop(); else resume() }
    const visibility = () => { if (document.visibilityState === 'visible') resume(); else stop() }

    resize()
    resume()
    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('pointermove', track, { passive: true })
    window.addEventListener('pointerdown', burst, { passive: true })
    window.addEventListener('blur', leave)
    document.addEventListener('pointerleave', leave)
    document.addEventListener('visibilitychange', visibility)
    reduced.addEventListener?.('change', mediaChange)
    return () => {
      stop()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', track)
      window.removeEventListener('pointerdown', burst)
      window.removeEventListener('blur', leave)
      document.removeEventListener('pointerleave', leave)
      document.removeEventListener('visibilitychange', visibility)
      reduced.removeEventListener?.('change', mediaChange)
    }
  }, [active])

  if (!active) return null
  return <canvas className="aula-xmas-snow-canvas" ref={ref} aria-hidden="true"/>
}
