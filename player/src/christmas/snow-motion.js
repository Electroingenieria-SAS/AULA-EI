// Física sencilla para la nieve de temporada. No depende del DOM ni de React.
const fractional = (value) => value - Math.floor(value)
const seeded = (index, salt) => fractional(Math.sin((index + 1) * 127.1 + salt * 311.7) * 43758.5453)
export const SNOW_INTERACTIVE_RADIUS = 158

export function snowBudget({ width, saveData = false, reducedMotion = false, deviceMemory = 4, hardwareConcurrency = 4 } = {}) {
  if (saveData || reducedMotion) return 0
  const smallDevice = deviceMemory <= 2 || hardwareConcurrency <= 2
  const count = width <= 420 ? 20 : width <= 900 ? 28 : width <= 1300 ? 46 : 64
  return smallDevice ? Math.min(18, Math.ceil(count * .46)) : count
}

export function createSnowflake(index, width, height) {
  const depth = .28 + seeded(index, 1) * .72
  return {
    x: seeded(index, 2) * width,
    y: seeded(index, 3) * height,
    size: (seeded(index, 4) < .63 ? 1.5 : 2.7) + depth * (seeded(index, 5) < .68 ? 2.2 : 3.4),
    speed: 17 + depth * 30,
    wind: -4 + seeded(index, 6) * 10,
    phase: seeded(index, 7) * Math.PI * 2,
    opacity: .40 + depth * .44,
    kind: seeded(index, 8) > .63 ? 'crystal' : 'dot',
    spin: seeded(index, 9) * Math.PI,
    vx: 0,
    vy: 0,
  }
}

export function advanceSnowflake(flake, dt, time, width, height, pointer) {
  const distanceX = flake.x - (pointer?.x ?? -1000)
  const distanceY = flake.y - (pointer?.y ?? -1000)
  const distance = Math.hypot(distanceX, distanceY)
  const radius = SNOW_INTERACTIVE_RADIUS * (.68 + flake.size / 7)
  if (pointer?.inside && distance < radius && distance > .5) {
    const closeness = 1 - distance / radius
    const strength = closeness * closeness * (pointer.strength || 1)
    const travel = Math.min(1, Math.hypot(pointer.vx || 0, pointer.vy || 0) / 55)
    const push = 590 * strength
    const swirl = 165 * strength * travel
    flake.vx += ((distanceX / distance) * push - (distanceY / distance) * swirl) * dt
    flake.vy += ((distanceY / distance) * push + (distanceX / distance) * swirl) * dt
  }
  const drag = Math.exp(-3.2 * dt)
  flake.vx = Math.max(-145, Math.min(145, flake.vx * drag))
  flake.vy = Math.max(-145, Math.min(145, flake.vy * drag))
  flake.x += (flake.wind + Math.sin(time / 2050 + flake.phase) * 9 + flake.vx) * dt
  flake.y += (flake.speed + flake.vy) * dt
  flake.spin += (flake.vx * .006 + .28) * dt

  if (flake.y > height + 12) {
    flake.y = -12
    flake.x = (flake.x + width * .37) % width
    flake.vx = 0
    flake.vy = 0
  }
  if (flake.x > width + 14) flake.x = -13
  else if (flake.x < -14) flake.x = width + 13
  return flake
}

export function createSnowBurst(x, y, seed = 0, total = 11) {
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
