import {plate, fmt, pt, muted, grid, teal, blue, ink, rust} from './plate.js'
import {check} from './input.js'

const score = v => v === null ? 'N/A' : v ? 'Pass' : 'Drop'
const tone = {axial: teal, tangential: blue, oblique: rust}
const unit = x => fmt(x.value, 3) + ' ' + x.unit

function spectrum(p, room) {
  const {modes, counts, bonello, cutoff} = room
  const {label, line, rect, path} = p
  rect(24, 190, 1032, 275, 'white', 12)
  label(46, 220, '01   Modal spectrum', 19, ink, 700)
  const coincident = bonello.bins.some(bin => bin.coincidence)
  label(1032, 220, 'Bonello  ·  ' + (coincident ? 'Fail (coincident)' : score(bonello.pass)) + '     /     ' + modes.length + ' modes', 16, ink, 600, 'end')
  const bins = bonello.bins
  if (!bins.length) {
    label(540, 330, 'No modes below the cutoff. Raise cutoff to sample the first resonance.', 19, muted, 400, 'middle')
    return
  }
  const left = 193, right = 1030, step = (right - left) / bins.length
  const x = f => left + step * (.5 + 3 * Math.log2(f / bins[0].center))
  const max = Math.max(...bins.map(b => b.count), 1)
  const showEvery = Math.ceil(48 / step)
  const kinds = Object.keys(tone)
  bins.forEach((bin, i) => {
    const start = left + i * step, mid = start + step / 2
    line(start, 241, start, 412)
    const h = 69 * bin.count / max
    const color = bin.drop || bin.coincidence ? rust : bin.partial ? '#b8c7ce' : '#74b9ad'
    rect(start + .12 * step, 412 - h, step * .76, h, color)
    if (step >= 30 || i % showEvery === 0) label(mid, 405 - h, bin.count, 13, bin.drop ? rust : ink, 500, 'middle')
    if (i % showEvery === 0) label(mid, 435, fmt(bin.center, bin.center < 10 ? 1 : 0), 13, muted, 400, 'middle')
  })
  kinds.forEach((kind, i) => {
    const y = 253 + i * 26
    label(46, y + 4, kind + '  ' + counts[kind], 14, tone[kind], 600)
    line(left, y, right, y)
    const ticks = []
    for (const m of modes) if (m.kind === kind) ticks.push('M' + pt(x(m.frequency)) + ' ' + (y - 10) + 'v20')
    path(ticks.join(''), tone[kind], 1.4)
  })
  const edge = Math.min(right, x(cutoff))
  line(edge, 241, edge, 413, ink, 1.3, '4 4')
  line(left, 412, right, 412)
  label(46, 369, 'Modes / third', 15, muted)
  label(46, 390, coincident ? 'red = Bonello fail' : 'red = decrease', 13, rust)
  label(46, 409, 'gray = partial', 13, muted)
  label(46, 435, 'Hz · log scale', 14, muted)
  if (modes.length) label(267, 220, 'First  ' + fmt(modes[0].frequency) + ' Hz', 15, muted)
}

function decayPlot({label, line, dot, path}, rt) {
  const finite = rt.map(b => b.sabine).filter(Number.isFinite)
  if (!finite.length) {
    label(280, 610, 'RT60 = ∞', 25, ink, 700, 'middle')
    label(280, 646, 'No finite decay in any octave band.', 17, muted, 400, 'middle')
    return
  }
  label(254, 514, 'Sabine', 15, blue, 700)
  label(335, 514, 'Eyring', 15, teal, 700)
  const top = Math.min(Number.MAX_VALUE, Math.max(...finite) * 1.1)
  label(46, fmt(top).length > 5 ? 533 : 550, 's', 14, muted)
  const x = i => 108 + i * 76, y = t => 706 - 156 * (t / top)
  for (let i = 0; i <= 4; i++) {
    const t = top * (i / 4)
    line(101, y(t), 495, y(t))
    label(91, y(t) + 4, fmt(t), 13, muted, 400, 'end')
  }
  rt.forEach((b, i) => label(x(i), 730, b.hz, 14, muted, 400, 'middle'))
  for (const [key, color] of [['sabine', blue], ['eyring', teal]]) {
    let d = '', previous = ''
    rt.forEach((b, i) => {
      if (!Number.isFinite(b[key])) { previous = ''; return }
      const point = x(i) + ' ' + pt(y(b[key]))
      if (previous) d += 'M' + previous + 'L' + point
      previous = point
      dot(x(i), y(b[key]), key === 'sabine' ? 5 : 3.5, color)
    })
    path(d, color, 2.5, 'none', 1, key === 'eyring' ? '7 4' : '')
  }
}

function reverberation(p, room) {
  const {rect, label, line} = p
  const {rt} = room
  rect(24, 480, 1032, 274, 'white', 12)
  label(46, 514, '02   Octave decay', 19, ink, 700)
  decayPlot(p, rt)
  const cols = [580, 676, 796, 909, 1029]
  const row = (i, values) => values.forEach((value, j) => {
    label(cols[j], 516 + 34 * i, value, 15, [ink, muted, blue, teal, ink][j], i ? 400 : 700, 'end')
  })
  row(0, ['Hz', 'Mean α', 'Sabine · s', 'Eyring · s', 'Fitzroy · s'])
  rt.forEach((b, i) => {
    line(534, 528 + 34 * i, 1031, 528 + 34 * i, grid)
    row(i + 1, [b.hz, ...[b.alpha, b.sabine, b.eyring, b.fitzroy].map(x => fmt(x, 3))])
  })
}

export function svg({room, results, temperature, c}) {
  const rows = Math.ceil(results.length / 3)
  const y = room ? 773 : 199
  const p = plate('Room Acoustics Studio', 'Logarithmic mode comb, third-octave counts and octave decay where a room is specified. All lengths in metres.', y + 65 + rows * 70)
  const {header, metrics, label, line} = p
  header('ACOUSTICS     /     ' + (room ? 'ROOM STUDY' : 'SOUND LEVELS & TUNING'),
    room ? room.dims.map(d => fmt(d, 3)).join(' × ') + ' m' : 'Propagation & treatment',
    fmt(temperature) + ' °C     /     ' + fmt(c) + ' m/s' + (room ? '     /     ≤ ' + fmt(room.cutoff) + ' Hz' : ''))
  if (room) {
    metrics([['VOLUME', fmt(room.volume) + ' m³'], ['MID RT60', fmt(room.mid, 3) + ' s'],
      ['SCHROEDER', fmt(room.schroeder, 1) + ' Hz'], ['CRITICAL DIST.', fmt(room.critical) + ' m'],
      ['BOLT AREA', room.bolt.inside ? 'Inside' : 'Outside', room.bolt.inside ? teal : rust]])
    spectrum(p, room)
    reverberation(p, room)
  } else metrics([['TEMPERATURE', fmt(temperature) + ' °C'], ['SPEED OF SOUND', fmt(c) + ' m/s'], ['WAVELENGTH AT 1 kHz', fmt(c, 1) + ' mm']])
  results.forEach((item, i) => {
    const a = 36 + 336 * (i % 3), b = y + 70 * Math.floor(i / 3)
    line(a, b, a + 310, b)
    label(a, b + 24, item.label, 15, muted)
    label(a, b + 51, unit(item), 20, ink, 600)
  })
  const note = room?.bonello.bins.some(b => b.coincidence) ? 'Bonello flags sparse coincidences.' : 'Bonello excludes the partial band.'
  return p.finish(room ? 'Mid RT60 uses 500 Hz and 1 kHz Eyring.   /   Q = ' + fmt(room.q) + '   /   ' + note + '   /   ∞ means no finite limit.'
    : 'Free-field propagation   /   Coherent sources are in phase.   /   Resonator tuning assumes lumped elements.')
}

export function report({room, results, c, temperature}) {
  const lines = ['Room Acoustics Studio', fmt(temperature) + ' °C · ' + fmt(c, 4) + ' m/s']
  if (room) {
    const {dims, volume, rt, counts, modes, bonello, bolt, mid, rows, q, cutoff} = room
    lines.push(dims.join(' × ') + ' m · ' + fmt(volume, 4) + ' m³',
      'Bolt ' + (bolt.inside ? 'inside' : 'outside') + ' · 1 / ' + fmt(bolt.width, 4) + ' / ' + fmt(bolt.length, 4),
      'Mid Eyring ' + fmt(mid, 4) + ' s · Schroeder ' + fmt(room.schroeder) + ' Hz · Critical distance ' + fmt(room.critical, 4) + ' m at Q ' + q,
      '', 'Face · m² · α at 125, 250, 500, 1000, 2000, 4000 Hz',
      ...rows.map(r => [r.face, fmt(r.area, 4), ...r.alpha].join('\t')),
      '', 'Hz\tSabins\tMean α\tSabine s\tEyring s\tFitzroy s',
      ...rt.map(b => [b.hz, b.sabins, b.alpha, b.sabine, b.eyring, b.fitzroy].map(x => fmt(x, 5)).join('\t')),
      '', modes.length + ' modes ≤ ' + cutoff + ' Hz · ' + Object.keys(counts).map(k => k + ' ' + counts[k]).join(' / '),
      'Bonello · ' + (bonello.pass === false ? 'Fail' : score(bonello.pass)) + ' · monotonicity · ' + score(bonello.monotone), 'Third Hz\tCount\tNote',
      ...bonello.bins.map(b => [fmt(b.center), b.count, [b.drop && 'decrease', b.coincidence && 'coincident', b.partial && 'partial'].filter(Boolean).join(', ')].join('\t')),
      '', 'First 16 modes · full list available as CSV',
      ...modes.slice(0, 16).map(m => fmt(m.frequency, 4) + ' Hz   (' + [m.p, m.q, m.r].join(',') + ')   ' + m.kind))
  }
  for (const item of results) lines.push(item.label + ' (' + item.args.join(', ') + ') = ' + unit(item))
  return lines.join('\n')
}

export function csv({room}) {
  check(room, 'Add a room to export modal frequencies.')
  return ['p,q,r,kind,frequency_Hz', ...room.modes.map(m => [m.p, m.q, m.r, m.kind, fmt(m.frequency, 8)].join(','))].join('\n')
}
