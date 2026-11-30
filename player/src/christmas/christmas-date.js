// La temporada y el contador siempre toman como referencia la hora de Colombia.
const bogotaDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota', year: 'numeric', month: 'numeric', day: 'numeric',
})

function colombiaCalendar(date) {
  const parts = bogotaDate.formatToParts(date)
  const value = (name) => Number(parts.find((part) => part.type === name)?.value || 0)
  return { year: value('year'), month: value('month'), day: value('day') }
}

export function isChristmasSeason(now = new Date()) {
  const { year, month, day } = colombiaCalendar(now)
  return year === 2026 && ((month === 11 && day >= 30) || month === 12)
}

export function getChristmasCountdown(now = new Date()) {
  const { year, month, day } = colombiaCalendar(now)
  // Colombia permanece en UTC-5; las 00:00 del 25/12 son las 05:00 UTC.
  const christmasUtc = Date.UTC(year, 11, 25, 5, 0, 0)
  const secondsLeft = Math.max(0, Math.ceil((christmasUtc - now.getTime()) / 1000))
  return {
    days: Math.floor(secondsLeft / 86400),
    hours: Math.floor((secondsLeft % 86400) / 3600),
    minutes: Math.floor((secondsLeft % 3600) / 60),
    seconds: secondsLeft % 60,
    arrived: (month === 12 && day >= 25) || secondsLeft === 0,
    year,
  }
}
