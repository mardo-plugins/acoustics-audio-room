import {check, number} from './input.js'
import {speedOfSound} from './room.js'

function positive(x, name) { return number(x, name, 1e-9, 1e9) }

export function helmholtz(volume, radius, length, correction = 1.7, c = speedOfSound()) {
  const r = positive(radius, 'neck radius')
  const effective = positive(length, 'neck length') + number(correction, 'end correction', 0, 10) * r
  return positive(c, 'sound velocity') / (2 * Math.PI) * Math.sqrt(Math.PI * r * r / (positive(volume, 'volume') * effective))
}

export function perforatedPanel(depth, radius, pitch, thickness, correction = 1.7, c = speedOfSound()) {
  check(positive(pitch, 'pitch') >= 2 * positive(radius, 'hole radius'), 'Pitch must be at least the hole diameter')
  // One square cell per hole on a regular grid.
  return helmholtz(positive(depth, 'depth') * pitch ** 2, radius, thickness, correction, c)
}

export function quarterWave(hz, c = speedOfSound()) {
  return positive(c, 'sound velocity') / (4 * positive(hz, 'target frequency'))
}

export function addLevels(levels, coherent = false) {
  check(Array.isArray(levels) && levels.length > 0 && levels.length <= 256, 'Supply 1–256 levels')
  const db = Array.from(levels, x => number(x, 'dB SPL', -1e4, 1e4))
  const factor = coherent ? 20 : 10
  const peak = Math.max(...db)
  return peak + factor * Math.log10(db.reduce((sum, x) => sum + 10 ** ((x - peak) / factor), 0))
}

export function attenuation(from, to) {
  return -20 * Math.log10(positive(to, 'receiver distance') / positive(from, 'reference distance'))
}
