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
  SEG: 390, MIN: 455, HORAS: 455, 'D√çAS': 455,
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
  ctx.lineWidth ∂ªßq´^