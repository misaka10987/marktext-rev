import commonMark from './commonMark/commonmark.0.30.json'
import gfm from './gfm/gfm.0.29.json'
import { passes } from './help'

// Verified against the original parser (1e9320b). Never refresh these from a report.
const knownFailures = {
  commonMark: new Set([
    23, 28, 32, 33, 81, 82, 95, 171, 195, 200, 202, 236,
    237, 255, 257, 262, 264, 273, 274, 276, 278, 280, 284, 295,
    297, 306, 307, 310, 311, 312, 313, 315, 317, 318, 319, 368,
    372, 388, 390, 401, 406, 407, 412, 413, 414, 415, 416, 417,
    418, 424, 425, 431, 441, 442, 443, 444, 445, 446, 453, 454,
    455, 456, 457, 458, 465, 466, 467, 470, 471, 477, 478, 492,
    493, 496, 502, 506, 511, 517, 518, 519, 527, 531, 532, 533,
    535, 537, 539, 563, 571, 573, 574, 578, 580, 581, 582, 583,
    584, 585, 586, 587, 588, 590, 601, 607, 610, 611, 625, 626,
  ]),
  gfm: new Set([653])
}

const regressionOnly = process.argv.includes('--regressions')
for (const name of ['commonMark', 'gfm'] as const) {
  const examples = { commonMark, gfm }[name]
  const failures = examples.filter(example => !passes(example))
  console.log(name, examples.length - failures.length, 'of', examples.length, 'passed')
  const unexpected = regressionOnly
    ? failures.filter(example => !knownFailures[name].has(example.example))
    : failures
  if (unexpected.length) {
    console.error(regressionOnly ? 'New failures' : 'Failed examples', unexpected.map(example => example.example).join(', '))
    process.exitCode = 1
  }
  if (regressionOnly) {
    const resolved = [...knownFailures[name]].filter(id => !failures.some(example => example.example === id))
    if (resolved.length) {
      console.error('Review and remove obsolete baseline entries', resolved.join(', '))
      process.exitCode = 1
    }
  }
}
