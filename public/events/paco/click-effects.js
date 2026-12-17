// Port of Aula EI ChristmasClickBursts and snow-motion, same physics and palette.
const PacoClickEffects=(()=>{
 const fractional = (value) => value - Math.floor(value)
const seeded = (index, salt) => fractional(Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453)

 function createSnowBurst(x, y, seed = 0, total = 11) {
  return Array.from({ length: total }, (_, i) => {
    const theta = (i / total) * Math.PI * 2 + seeded(i, seed + 2) * .28
    const speed = 42 + seeded(i, seed + 3) * 74
    return {
      x, y, vx: Math.cos(theta) * speed,
      vy: Math.sin(theta) * speed - 15,
      life: .65 + seeded(i, seed + 4) * .3,
      maxLife: .65 + seeded(i, seed + 4) * .3,
      radius: 1.2 + seeded(i, seed + 5) * 1.7,
      gold: i % 4 === 0,
    }
  })
}

 let initialized=false;
 function init(){
  if(initialized)return;initialized=true;
  const canvas=document.createElement('canvas');canvas.className='paco-click-burst-overlay';canvas.setAttribute('aria-hidden','true');document.body.append(canvas);
  const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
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
      if (![0, 2].includes(event.button) || event.isPrimary === false ||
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


 }
 return {init};
})();
