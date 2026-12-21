import commonMark from './commonMark/commonmark.0.30.json'
import gfm from './gfm/gfm.0.29.json'
import { passes } from './help'

for (const [name, examples] of Object.entries({ commonMark, gfm })) {
  const failures = examples.filter(example => !passes(example))
  console.log(name, examples.length - failures.length, 'of', examples.length, 'passed')
  if (failures.length) {
    console.error('Failed examples', failures.map(example => example.example).join(', '))
    process.exitCode = 1
  }
}
