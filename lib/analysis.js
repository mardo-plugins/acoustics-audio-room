import {number, parseLines, check} from './input.js'
import {auditRoom, speedOfSound, coefficients} from './room.js'
import {addLevels, attenuation, helmholtz, perforatedPanel, quarterWave} from './sound.js'

function finish(args) {
  const value = args.length === 1 && /^[a-z]/.test(args[0]) ? args[0] : args
  return coefficients(value)
}

export function audit(source) {
  const config = {finishes: {}, patches: [], q: 1, cutoff: 200}
  const tasks = []
  let dims, temperature = 20, roomOption = false
  parseLines(source, (op, args, arity) => {
    const scalar = (name, min, max) => { arity(1); return number(args[0], name, min, max) }
    if (op === 'room') {
      arity(3)
      dims = args.map(x => number(x, 'dimension (m)', .01, 10000))
    } else if (op === 'temperature') temperature = scalar('temperature (°C)', -100, 100)
    else if (op === 'cutoff') { config.cutoff = scalar('cutoff (Hz)', .01, 20000); roomOption = true }
    else if (op === 'q') { config.q = scalar('directivity Q', 1e-6, 1e6); roomOption = true }
    else if (['walls', 'floor', 'ceiling', 'front', 'back', 'left', 'right'].includes(op)) {
      arity(1, 6)
      config.finishes[op] = finish(args)
      roomOption = true
    } else if (op === 'patch') {
      arity(3, 8, false)
      config.patches.push({face: args[0], area: number(args[1], 'patch area', 1e-9), material: finish(args.slice(2))})
      roomOption = true
    } else {
      if (op === 'helmholtz') arity(3, 4)
      else if (op === 'panel') arity(4, 5)
      else if (op === 'quarter') arity(1)
      else if (op === 'spl' || op === 'coherent') arity(1, 256)
      else if (op === 'distance') arity(3)
      else throw new Error('Unknown instruction ' + op)
      tasks.push([op, args.map(x => number(x, op))])
    }
  })
  check(dims || !roomOption, 'Add room L W H before using room options')
  config.c = speedOfSound(temperature)
  const room = dims ? auditRoom(dims, config) : null
  const results = []
  for (const [key, a] of tasks) {
    const [v, r, l, k, e] = a
    const add = (label, value, unit) => results.push({key, args: a, label, value, unit})
    if (key === 'helmholtz') add('Helmholtz', helmholtz(v, r, l, k, config.c), 'Hz')
    if (key === 'panel') add('Perforated panel', perforatedPanel(v, r, l, k, e, config.c), 'Hz')
    if (key === 'quarter') add('Quarter wave', quarterWave(v, config.c), 'm')
    if (key === 'spl') add('Incoherent sum', addLevels(a), 'dB')
    if (key === 'coherent') add('In-phase sum', addLevels(a, true), 'dB')
    if (key === 'distance') add('Free field', v + attenuation(r, l), 'dB')
  }
  return {room, temperature, c: config.c, results}
}
