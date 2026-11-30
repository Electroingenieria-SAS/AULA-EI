import React, { useLayoutEffect, useRef } from 'react'

/**
 * Small, original Canvas burn for the AULA EI countdown.
 * The approved Calidosos Team effect informs the visual language:
 * ONLY the old page burns (charred irregular edge, embers, smoke, ash);
 * the next value stays fully rendered as accessible text underneath.
 *
 * No dependencies, external assets, global listeners left behind, or
 * blocking interactions. One tiny canvas is active only while a value changes.
 */
const TONES = Object.freeze({
  red: { paper: '#9d414c', edge: '#682730', ink: '#fffaf6' },
  green: { paper: '#2b6b56', edge: '#1b4439', ink: '#f8fff9' },
  blue: { paper: '#215e8c', edge: '#184568', ink: '#f8fcff' },
  gold: { paper: '#e7bd60', edge: '#ae832a', ink: '#263747' },
})

export const CHRISTMAS_BURN_DURATION = Object.freeze({
  SEG: 390, MIN: 455, HORAS: 455, 'DÍAS': 455,
})

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

function renderOriginalPaper(ctx, width, height, digit, label, tone, textStyle) {
  const t = TONES[tone] || TONES.blue
  roundRectPath(ctx, 1, 1, width - 2, height - 2, 10)
  ctx.fillStyle = t.paper
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,.23)'
  ctx.lineWidth = 1
  ctx.stroke()

  const paperLight = ctx.createLinearGradient(0, 0, width, height)
  paperLight.addColorStop(0, 'rgba(255,255,255,.17)')
  paperLight.addColorStop(.5, 'rgba(255,255,255,0)')
  paperLight.addColorStop(1, 'rgba(0,0,0,.07)')
  ctx.fillStyle = paperLight
  roundRectPath(ctx, 1, 1, width - 2, height - 2, 10)
  ctx.fill()

  ctx.fillStyle = 'rgba(21,40,46,.38)'
  for (const x of [width * .31, width * .69]) {
    ctx.beginPath()
    ctx.arc(x, 8, 2.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.lineWidth = .75
  ctx.strokeStyle = 'rgba(255,255,255,.26)'
  ctx.setLineDash([2, 3.5])
  ctx.beginPath()
  ctx.moveTo(10, 15)
  ctx.lineTo(width - 10, 15)
  ctx.stroke()
  ctx.setLineDash([])

  const fontSize = Math.min(38, Math.max(24, width * .32))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = t.ink
  ctx.font = (textStyle?.weight || 900) + ' ' + (textStyle?.size || fontSize) + 'px ' + (textStyle?.family || 'system-ui, sans-serif')
  ctx.fillText(digit, width / 2, height * .54, width - 10)
  ctx.globalAlpha = .91
  ctx.font = '800 ' + (textStyle?.labelSize || Math.max(8, Math.min(10, width * .11))) + 'px ' + (textStyle?.family || 'system-ui, sans-serif')
  ctx.fillText(label, width / 2, height - 12, width - 8)
  ctx.globalAlpha = 1
}

function edgeY(x, width, height, progress) {
  const curl = Math.sin(x * .15 + progress * 10) * 3.4
    + Math.sin(x * .33 - progress * 7) * 1.7
    + Math.cos(x * .068 + progress * 17) * 1.8
  return height * (1.04 - 1.14 * progress) + curl
}

function drawBurn(ctx, source, w, h, progress, elapsed) {
  ctx.clearRect(0, 0, w, h)
  if (progress >= .995) return

  // Old card remains only above the advancing fire line.
  ctx.save()
  roundRectPath(ctx, 1, 1, w - 2, h - 2, 10)
  ctx.clip()
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(w, 0)
  for (let x = w; x >= 0; x -= 3) {
    ctx.lineTo(x, edgeY(x, w, h, progress))
  }
  ctx.lineTo(0, 0)
  ctx.closePath()
  ctx.clip()
  ctx.drawImage(source, 0, 0, w, h)
  ctx.restore()

  if (progress < .035 || progress > .96) return
  const e = edgeY(w / 2, w, h, progress)
  if (e < -8 || e > h + 6) return

  // Glowing carbon line: dark outer ash, amber heat, bright narrow core.
  ctx.save()
  // Keep every hot pixel *inside* the card, including on HiDPI screens.
  // This removes the former red/orange vertical seam on the right edge.
  roundRectPath(ctx, 4, 4, w - 8, h - 8, 8)
  ctx.clip()
  ctx.beginPath()
  for (let x = 5; x <= w - 5; x += 2) {
    const y = edgeY(x, w, h, progress)
    if (x === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(45,35,32,.78)'
  ctx.lineWidth = 5.2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(190,137,74,.60)'
  ctx.shadowColor = 'rgba(238,188,109,.32)'
  ctx.shadowBlur = 5
  ctx.lineWidth = 2.0
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(255,222,153,.58)'
  ctx.lineWidth = .85
  ctx.stroke()

  // Animated tongues of flame; tiny enough to avoid a distracting fire overlay.
  const glow = ctx.createLinearGradient(0, e - 20, 0, e + 4)
  glow.addColorStop(0, 'rgba(255,219,107,0)')
  glow.addColorStop(.55, 'rgba(255,177,57,.72)')
  glow.addColorStop(1, 'rgba(197,113,47,.68)')
  ctx.fillStyle = glow
  for (let i = 0; i < 9; i += 1) {
    const x = (i + .5) * w / 9
    const y = edgeY(x, w, h, progress)
    const flameHeight = 6 + (Math.sin(i * 2.13 + elapsed * .018) + 1) * 5.8
    const sway = Math.sin(elapsed * .014 + i * 1.7) * 2
    ctx.beginPath()
    ctx.moveTo(x - 3.7, y + 2)
    ctx.quadraticCurveTo(x - 5, y - flameHeight * .45, x + sway, y - flameHeight)
    ctx.quadraticCurveTo(x + 5, y - flameHeight * .4, x + 3.7, y + 2)
    ctx.closePath()
    ctx.fill()
  }

  // Smoke wisps, sparks and sparse ash follow the leading edge, not the cursor.
  for (let i = 0; i < 11; i += 1) {
    const x = ((i * 37 + 13) % 101) / 101 * w
    const y = edgeY(x, w, h, progress)
    const phase = (elapsed * (.00065 + (i % 3) * .0002) + i * .27) % 1
    const smokeX = x + Math.sin(phase * 5 + i) * 5
    const smokeY = y - 4 - phase * 25
    if (smokeY < 0 || smokeY > h) continue
    const alpha = (.13 * (1 - phase)) * Math.min(1, progress * 10)
    ctx.fillStyle = 'rgba(96,104,109,' + alpha.toFixed(3) + ')'
    ctx.beginPath()
    ctx.arc(smokeX, smokeY, 2.4 + phase * 4.6, 0, Math.PI * 2)
    ctx.fill()
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,181,71,' + (.8 * (1-phase)).toFixed(3) + ')'
      ctx.beginPath()
      ctx.arc(x + Math.cos(i * 3) * 4, y - 4 - phase * 16, .8 + (i % 3) * .25, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

export default function ChristmasBurnPage({ previous, label, tone, onFinish }) {
  const canvasRef = useRef(null)
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (media.matches || document.visibilityState === 'hidden') {
      finishRef.current?.()
      return undefined
    }
    const rect = canvas.getBoundingClientRect()
    const w = Math.max(1, rect.width)
    const h = Math.max(1, rect.height)
    if (w < 6 || h < 6) {
      finishRef.current?.()
      return undefined
    }
    // A hidden calendar does not need GPU frames or timer animations.
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) {
      finishRef.current?.()
      return undefined
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true })
    if (!ctx) { finishRef.current?.(); return undefined }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const paper = document.createElement('canvas')
    paper.width = canvas.width
    paper.height = canvas.height
    const paperCtx = paper.getContext('2d')
    if (!paperCtx) { finishRef.current?.(); return undefined }
    paperCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const numberNode = canvas.parentElement?.querySelector('.aula-xmas-paper-number strong')
    const labelNode = canvas.parentElement?.querySelector('.aula-xmas-paper-caption')
    const numberCss = numberNode ? window.getComputedStyle(numberNode) : null
    const labelCss = labelNode ? window.getComputedStyle(labelNode) : null
    renderOriginalPaper(paperCtx, w, h, previous, label, tone, {
      family: numberCss?.fontFamily,
      weight: numberCss?.fontWeight,
      size: numberCss ? parseFloat(numberCss.fontSize) : undefined,
      labelSize: labelCss ? parseFloat(labelCss.fontSize) : undefined,
    })

    const duration = CHRISTMAS_BURN_DURATION[label] || 455
    const startedAt = performance.now()
    let raf = 0
    let ended = false
    function finish() {
      if (ended) return
      ended = true
      finishRef.current?.()
    }
    function animate(now) {
      if (ended) return
      const raw = Math.min(1, (now - startedAt) / duration)
      // Steady combustion across the full card, no holds or page-turn delays.
      const progress = raw * raw * (3 - 2 * raw)
      drawBurn(ctx, paper, w, h, progress, now - startedAt)
      if (raw < 1) raf = requestAnimationFrame(animate)
      else finish()
    }
    function onHidden() {
      if (document.visibilityState === 'hidden') finish()
    }
    function onMotionChange() {
      if (media.matches) finish()
    }
    const observer = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([entry]) => { if (!entry?.isIntersecting) finish() }, { threshold: .01 })
      : null
    observer?.observe(canvas)
    document.addEventListener('visibilitychange', onHidden)
    media.addEventListener?.('change', onMotionChange)
    drawBurn(ctx, paper, w, h, 0, 0)
    raf = requestAnimationFrame(animate)
    return () => {
      ended = true
      cancelAnimationFrame(raf)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onHidden)
      media.removeEventListener?.('change', onMotionChange)
    }
  }, [previous, label, tone])

  return <canvas ref={canvasRef} className="aula-xmas-paper-burn-canvas"
    aria-hidden="true" role="presentation" />
}
