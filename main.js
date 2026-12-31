import {editorStudio} from './lib/editor.js'
import {audit} from './lib/analysis.js'
import {svg, report, csv} from './lib/studio.js'

export const example = [
  '```acoustics', 'room 6.4 4.5 2.8', 'cutoff 220', 'temperature 21', 'q 2',
  'walls gypsum', 'floor wood', 'ceiling tile', 'patch back 4 wool',
  'helmholtz .04 .037 .08', 'panel .12 .003 .032 .012', 'quarter 125',
  'spl 78 80 74', 'coherent 74 74', 'distance 85 1 4', '```'
].join('\n')

export function onLoad(context) {
  return editorStudio(context, {name: 'acoustics', languages: ['acoustics', 'room', 'spl'], example, audit, svg, report, csv})
}
