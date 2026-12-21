// This file is copy from marked and modified.
import { differ, passes, padding, type Example } from '../help.ts'
import { MT_MARKED_OPTIONS } from '../config.ts'
import { marked as markedJs } from 'marked'
import marked from '../../../src/muya/lib/parser/marked/index.js'
import fs from 'fs'
import path from 'path'

const getSpecs = async () => {
  const version = '0.30'
  const response = await fetch(`https://spec.commonmark.org/${version}/spec.json`)
  if (!response.ok) throw new Error(`CommonMark returned HTTP ${response.status}`)
  const specs: unknown = await response.json()
  if (!Array.isArray(specs) || specs.length !== 652 || !specs.every(spec =>
    spec && typeof spec.markdown === 'string' && typeof spec.html === 'string' &&
    typeof spec.section === 'string' && Number.isInteger(spec.example))) {
    throw new Error('Invalid CommonMark 0.30 data')
  }
  return { specs: specs as Example[], version }
}

export const writeResult = (version: string, specs: Example[], type: 'commonmark' | 'gfm') => {
  let result = '## Test Result\n\n'
  // Compare the installed marked release against exactly the same examples.
  const markedSpecs = specs.map(({ markdown, html }) => ({
    shouldFail: !differ.isEqual(markedJs(markdown, { async: false }), html)
  }))
  const totalCount = specs.length
  const failedCount = specs.filter(s => s.shouldFail).length
  const classifiedResult: Record<string, { count: number, failed: number, failedExamples: number[] }> = Object.create(null)
  for (const spec of specs) {
    const { example, section, shouldFail } = spec
    const item = classifiedResult[section]
    if (item) {
      item.count++
      if (shouldFail) {
        item.failed++
        item.failedExamples.push(example)
      }
    } else {
      classifiedResult[section] = {
        count: 1,
        failed: 0,
        failedExamples: []
      }
      if (shouldFail) {
        classifiedResult[section].failed++
        classifiedResult[section].failedExamples.push(example)
      }
    }
  }
  result += `Total test ${totalCount} examples, and failed ${failedCount} examples:\n\n`

  // |section|failed/total|percentage|
  const sectionMaxLen = Math.max(...Object.keys(classifiedResult).map(key => key.length))
  const failedTotalLen = 15
  const percentageLen = 15
  result += `|${padding('Section', sectionMaxLen)}|${padding('Failed/Total', failedTotalLen)}|${padding('Percentage', percentageLen)}|\n`
  result += `|${padding('-'.repeat(sectionMaxLen - 2), sectionMaxLen, ':')}|${padding('-'.repeat(failedTotalLen - 2), failedTotalLen, ':')}|${padding('-'.repeat(percentageLen - 2), percentageLen, ':')}|\n`

  for (const key of Object.keys(classifiedResult)) {
    const { count, failed } = classifiedResult[key]

    result += `|${padding(key, sectionMaxLen)}`
    result += `|${padding(failed + '/' + count, failedTotalLen)}`
    result += `|${padding(((count - failed) / count * 100).toFixed(2) + '%', percentageLen)}|\n`
  }

  result += '\n'

  specs.filter(s => s.shouldFail)
    .forEach(spec => {
      const expectedHtml = spec.html
      const acturalHtml = marked(spec.markdown, MT_MARKED_OPTIONS)
      result += `**Example${spec.example}**\n\n`
      result += '```markdown\n'
      result += 'Markdown content\n'
      result += `${spec.markdown.replace(/`/g, '\\`')}\n`
      result += 'Expected Html\n'
      result += `${expectedHtml}\n`
      result += 'Actural Html\n'
      result += `${acturalHtml}\n`
      result += '```\n\n'
    })
  const failedPath = type === 'commonmark' ? `./${type}.${version}.md` : `../gfm/${type}.${version}.md`
  fs.writeFileSync(path.join(import.meta.dirname, failedPath), result)
  // compare with markedjs
  let compareResult = '## Compare with `marked.js`\n\n'
  compareResult += `Marked.js failed examples count: ${markedSpecs.filter(s => s.shouldFail).length}\n`
  compareResult += `MarkText failed examples count: ${failedCount}\n\n`
  let count = 0
  specs.forEach((spec, i) => {
    if (Boolean(spec.shouldFail) !== markedSpecs[i].shouldFail) {
      count++
      const acturalHtml = marked(spec.markdown, MT_MARKED_OPTIONS)

      compareResult += `**Example${spec.example}**\n\n`
      compareResult += `MarkText ${spec.shouldFail ? 'fail' : 'success'} and marked.js ${markedSpecs[i].shouldFail ? 'fail' : 'success'}\n\n`
      compareResult += '```markdown\n'
      compareResult += 'Markdown content\n'
      compareResult += `${spec.markdown.replace(/`/g, '\\`')}\n`
      compareResult += 'Expected Html\n'
      compareResult += `${spec.html}\n`
      compareResult += 'Actural Html\n'
      compareResult += `${acturalHtml}\n`
      compareResult += 'marked.js html\n'
      compareResult += `${markedJs(spec.markdown)}\n`
      compareResult += '```\n\n'
    }
  })

  compareResult += `There are ${count} examples are different with marked.js.`
  const comparePath = type === 'commonmark' ? './compare.marked.md' : '../gfm/compare.marked.md'
  fs.writeFileSync(path.join(import.meta.dirname, comparePath), compareResult)
}

export const updateCommonMark = async () => {
  const { specs, version } = await getSpecs()

  specs.forEach(spec => {
    if (!passes(spec)) {
      spec.shouldFail = true
    }
  })
  fs.writeFileSync(path.join(import.meta.dirname, `./commonmark.${version}.json`), JSON.stringify(specs, null, 2) + '\n')
  writeResult(version, specs, 'commonmark')
}
