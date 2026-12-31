import {check, number} from './input.js'

export const bands = [125, 250, 500, 1000, 2000, 4000]
// Representative random-incidence examples. Substitute lab data for a real build.
export const materials = {
  concrete: [.01, .01, .02, .02, .02, .03],
  brick: [.03, .03, .03, .04, .05, .07],
  plaster: [.14, .10, .06, .05, .04, .04],
  gypsum: [.29, .10, .05, .04, .07, .09],
  glass: [.18, .06, .04, .03, .02, .02],
  wood: [.15, .11, .10, .07, .06, .07],
  carpet: [.08, .24, .57, .69, .71, .73],
  drape: [.14, .35, .55, .72, .70, .65],
  panel: [.30, .65, .90, .95, .95, .90],
  wool: [.45, .85, .96, .98, .98, .96],
  tile: [.20, .50, .65, .75, .80, .75],
  rigid: [0, 0, 0, 0, 0, 0],
  anechoic: [1, 1, 1, 1, 1, 1]
}

export function speedOfSound(t = 20) {
  return 331.3 * Math.sqrt(1 + number(t, 'temperature (°C)', -100, 100) / 273.15)
}

function dimensions(dims) {
  check(Array.isArray(dims) && dims.length === 3, 'Specify room length, width and height in metres')
  return Array.from(dims, x => number(x, 'dimension (m)', .01, 10000))
}

export function bolt(dims) {
  const [h, w, l] = dimensions(dims).sort((a, b) => a - b)
  const width = w / h, length = l / h
  return {width, length, inside: width < 3 && length < 3 &&
    1.1 * width <= length + 1e-12 && length <= 4.5 * width - 4 + 1e-12}
}

export function roomModes(dims, cutoff, c = speedOfSound()) {
  // Canonical order makes the floating-point sum identical for any axis permutation.
  const sizes = dimensions(dims)
  const axes = [0, 1, 2].sort((a, b) => sizes[a] - sizes[b])
  const [l, w, h] = axes.map(i => sizes[i])
  cutoff = number(cutoff, 'cutoff (Hz)', .01, 20000)
  c = number(c, 'sound velocity', 1, 10000)
  const scale = 2 * cutoff / c
  const limit = d => Math.floor(d * scale + 1e-10)
  const nx = limit(l), ny = limit(w), nz = limit(h)
  check((nx + 1) * (ny + 1) * (nz + 1) <= 60000, 'Lower cutoff to reduce the mode search volume.')
  const output = []
  const indices = [0, 0, 0]
  const kinds = ['', 'axial', 'tangential', 'oblique']
  for (let i = 0; i <= nx; i++) {
    indices[axes[0]] = i
    for (let j = 0; j <= ny; j++) {
      indices[axes[1]] = j
      const xy = (i / l) ** 2 + (j / w) ** 2
      for (let k = i || j ? 0 : 1; k <= nz; k++) {
        const frequency = c / 2 * Math.sqrt(xy + (k / h) ** 2)
        // Evaluating c/(2L) as (c/2)·(1/L) can round a boundary mode up.
        if (frequency - cutoff > 4 * Number.EPSILON * cutoff) break
        check(output.length < 12000, 'More than 12,000 modes. Lower the cutoff.')
        indices[axes[2]] = k
        output.push({p: indices[0], q: indices[1], r: indices[2], frequency: Math.min(frequency, cutoff),
          kind: kinds[Number(i > 0) + Number(j > 0) + Number(k > 0)]})
      }
    }
  }
  return output.sort((a, b) => a.frequency - b.frequency || a.p - b.p || a.q - b.q || a.r - b.r)
}

// Base-2 thirds referenced to 1 kHz. Include empty bins and mark the open high end.
export function bonello(modes, cutoff) {
  cutoff = number(cutoff, 'cutoff (Hz)', .01, 20000)
  if (!modes.length) return {bins: [], monotone: null, pass: null}
  const center = k => 1000 * 2 ** (k / 3)
  function band(f) {
    const k = Math.round(3 * Math.log2(f / 1000))
    // Use the same half-open boundaries for assignment and completeness.
    return f < center(k - .5) ? k - 1 : f >= center(k + .5) ? k + 1 : k
  }
  for (const {frequency} of modes) {
    check(Number.isFinite(frequency) && frequency / 1000 > 0 && frequency <= cutoff, 'Expected positive modes within the cutoff')
  }
  if (modes.some((m, i) => i && m.frequency < modes[i - 1].frequency)) {
    modes = modes.slice().sort((a, b) => a.frequency - b.frequency)
  }
  const first = band(modes[0].frequency)
  const last = band(cutoff)
  const bins = []
  for (let k = first; k <= last; k++) {
    bins.push({center: center(k), count: 0, partial: center(k + .5) > cutoff, drop: false, coincidence: false})
  }
  let previous = 0
  for (const {frequency} of modes) {
    const bin = bins[band(frequency) - first]
    if (bin.count && frequency - previous <= 4 * Number.EPSILON * frequency) bin.coincidence = true
    bin.count++
    previous = frequency
  }
  // Three coincident axial fundamentals imply a cube. Its next mode is
  // √2 times higher, outside this third even when the cutoff truncates it.
  const triple = modes.length >= 3 && modes.slice(0, 3).every(m => m.kind === 'axial' && m.frequency === modes[0].frequency)
  let comparisons = 0
  for (let i = 0; i < bins.length; i++) {
    const bin = bins[i]
    if (bin.count >= 5 || (bin.partial && !(i === 0 && triple))) bin.coincidence = false
    if (!i || bin.partial) continue
    comparisons++
    bin.drop = bin.count < bins[i - 1].count
  }
  const monotone = comparisons ? !bins.some(bin => bin.drop) : null
  return {bins, monotone, pass: bins.some(bin => bin.coincidence) ? false : monotone}
}

export function coefficients(spec) {
  if (typeof spec === 'string') {
    check(Object.hasOwn(materials, spec), 'Unknown material ' + spec)
    return materials[spec].slice()
  }
  check(Array.isArray(spec) && (spec.length === 1 || spec.length === 6), 'Use a material name, one α or six octave coefficients')
  return bands.map((_, i) => number(spec[spec.length === 1 ? 0 : i], 'absorption α', 0, 1))
}

// Each row is one homogeneous face or patch, normal to one of three axes.
export function surfaces(dims, finishes = {}, patches = []) {
  const [l, w, h] = dimensions(dims)
  const rows = []
  const faces = ['front', 'back', 'left', 'right', 'floor', 'ceiling']
  for (const key of Object.keys(finishes)) check(faces.includes(key) || key === 'walls', 'Unknown face ' + key)
  for (const patch of patches) check(faces.includes(patch.face), 'Unknown patch face ' + patch.face)
  faces.forEach((face, i) => {
    const axis = Math.floor(i / 2)
    const faceArea = [w * h, l * h, l * w][axis]
    let remaining = faceArea, tolerance = Number.EPSILON * faceArea
    const base = finishes[face] ?? (i < 4 ? finishes.walls ?? 'gypsum' : i === 4 ? 'wood' : 'plaster')
    const alpha = coefficients(base)
    for (const patch of patches) {
      if (patch.face !== face) continue
      const area = number(patch.area, 'patch area (m²)', 1e-9, 1e8)
      remaining -= area
      tolerance += Number.EPSILON * faceArea
      check(remaining >= -tolerance, 'Patches exceed the ' + face + ' area')
      rows.push({face, axis, area, alpha: coefficients(patch.material)})
    }
    if (remaining > tolerance) rows.push({face, axis, area: remaining, alpha})
  })
  return rows
}

export function decay(volume, rows) {
  volume = number(volume, 'volume (m³)', 1e-6, 1e12)
  const s = [0, 0, 0]
  const absorption = bands.map(() => [0, 0, 0])
  const reflection = bands.map(() => [0, 0, 0])
  for (const row of rows) {
    check([0, 1, 2].includes(row.axis), 'Expected a face normal to axis 0, 1 or 2')
    const area = number(row.area, 'surface area (m²)', Number.MIN_VALUE, 1e9)
    s[row.axis] += area
    coefficients(row.alpha).forEach((a, i) => {
      absorption[i][row.axis] += area * a
      reflection[i][row.axis] += area * (1 - a)
    })
  }
  check(s.every(x => x > 0), 'Provide surface area on all three axes')
  const total = s[0] + s[1] + s[2]
  const scale = .161 * volume / total
  // Use the smaller fraction directly. Subtracting a rounded mean α from
  // one can erase the last reflected energy in a nearly anechoic room.
  const loss = (a, r) => a <= .5 ? -Math.log1p(-a) : r === 0 ? Infinity : -Math.log(r)
  return bands.map((hz, i) => {
    const a = absorption[i], r = reflection[i]
    const sabins = a[0] + a[1] + a[2]
    const reflected = (r[0] + r[1] + r[2]) / total
    const alpha = sabins <= total / 2 ? sabins / total : 1 - reflected
    const sabine = scale / alpha
    const eyring = scale / loss(alpha, reflected)
    // Weight each term before division so a tiny loss needn't overflow Sᵢ/loss.
    const fitzroy = s.reduce((sum, area, j) =>
      sum + scale * (area / total) / loss(a[j] / area, r[j] / area), 0)
    return {hz, sabins, alpha, sabine, eyring, fitzroy}
  })
}

export function schroeder(rt, volume) {
  check(typeof rt === 'number' && rt >= 0 && Number.isFinite(volume) && volume > 0, 'Expected nonnegative decay time and positive volume')
  return 2000 * Math.sqrt(rt) / Math.sqrt(volume)
}

export function criticalDistance(rt, volume, directivity = 1) {
  check(typeof rt === 'number' && rt >= 0 && Number.isFinite(volume) && volume > 0, 'Expected nonnegative decay time and positive volume')
  return .057 * Math.sqrt(number(directivity, 'directivity Q', 1e-6, 1e6)) * Math.sqrt(volume) / Math.sqrt(rt)
}

export function auditRoom(dims, {cutoff = 200, c = speedOfSound(), finishes, patches, q = 1} = {}) {
  const [l, w, h] = dimensions(dims)
  const volume = l * w * h
  const rows = surfaces(dims, finishes, patches)
  const rt = decay(volume, rows)
  const mid = rt[2].eyring / 2 + rt[3].eyring / 2
  const modes = roomModes(dims, cutoff, c)
  const counts = {axial: 0, tangential: 0, oblique: 0}
  for (const m of modes) counts[m.kind]++
  return {dims, volume, rows, rt, mid, modes, counts, c, cutoff, q,
    schroeder: schroeder(mid, volume), critical: criticalDistance(mid, volume, q),
    bolt: bolt(dims), bonello: bonello(modes, cutoff)}
}
