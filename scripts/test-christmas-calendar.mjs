import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getChristmasCountdown } from '../player/src/christmas/christmas-date.js'

const file = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const holiday = file('player/src/christmas/ChristmasExperience.jsx')
const burn = file('player/src/christmas/ChristmasBurnPage.jsx')
const catalog = file('player/src/CatalogPage.jsx')
const styles = file('player/src/christmas/christmas.css')
const shell = file('player/src/LearnerShell.jsx')
const finale = file('player/src/christmas/christmas.css')

assert.match(holiday, /function PaperCalendarUnit/, 'Cuenta regresiva reutilizable por unidad')
assert.match(holiday, /lastValueRef\.current === printed/, 'Sólo iniciar una combustión cuando cambie el número')
assert.match(holiday, /useLayoutEffect\(\(\) => \{/, 'Preparar página anterior antes del repintado')
assert.match(holiday, /<ChristmasBurnPage key={burning\.serial}/, 'Se quema una hoja por cambio')
assert.match(holiday, /active\?\.serial === burning\.serial/, 'Una transición no borra otra más reciente')
assert.match(holiday, /aria-live="off"/, 'Evitar anuncios por segundo')
assert.doesNotMatch(holiday, /aula-xmas-paper-flip|setTurning|setFlying|rotateX/, 'Se eliminó el giro anterior')

assert.match(burn, /const TONES = Object\.freeze/, 'Reutilizar rojo, verde, azul y dorado')
assert.match(burn, /SEG: 390, MIN: 455/, 'Efecto rápido de 390-455 ms, compatible con el contador')
a���q�^