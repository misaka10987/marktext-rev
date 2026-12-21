import { readFileSync, readdirSync } from 'node:fs'
import { parse } from 'vue/compiler-sfc'

// Delete entries as each module migrates. New application code must be checked.
const legacy = new Set([
  'src/renderer/assets/symbolIcon/index.js',
  'src/renderer/commands/descriptions.js',
  'src/renderer/commands/fileEncoding.js',
  'src/renderer/commands/index.js',
  'src/renderer/commands/lineEnding.js',
  'src/renderer/commands/quickOpen.js',
  'src/renderer/commands/trailingNewline.js',
  'src/renderer/commands/utils.js',
  'src/renderer/contextMenu/editor/actions.js',
  'src/renderer/contextMenu/editor/index.js',
  'src/renderer/contextMenu/editor/menuItems.js',
  'src/renderer/contextMenu/editor/spellcheck.js',
  'src/renderer/contextMenu/sideBar/actions.js',
  'src/renderer/contextMenu/sideBar/index.js',
  'src/renderer/contextMenu/sideBar/menuItems.js',
  'src/renderer/contextMenu/tabs/actions.js',
  'src/renderer/contextMenu/tabs/index.js',
  'src/renderer/contextMenu/tabs/menuItems.js',
  'src/renderer/node/fileSearcher.js',
  'src/renderer/node/ripgrepSearcher.js',
  'src/renderer/spellchecker/dictionaryDownloader.js',
  'src/renderer/spellchecker/index.js',
  'src/renderer/spellchecker/languageMap.js',
])

const problems: string[] = []
for (const root of ['src', 'test/unit', 'test/specs', 'test/e2e']) {
  for (const entry of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const filename = root + '/' + entry.replaceAll('\\', '/')
    if (filename.startsWith('src/muya/') || filename.startsWith('test/unit/coverage/') || filename.startsWith('test/e2e/test-results/')) continue
    if (/\.[cm]?jsx?$/i.test(filename)) {
      if (!legacy.delete(filename)) problems.push(filename + ' requires TypeScript')
    } else if (filename.endsWith('.vue')) {
      const source = readFileSync(filename, 'utf8')
      const { script, scriptSetup } = parse({ source, filename })
      for (const block of [script, scriptSetup]) {
        if (block && (block.lang !== 'ts' || (block.src && !block.src.endsWith('.ts')))) {
          problems.push(filename + ' requires a TypeScript script')
        }
      }
    }
  }
}
for (const filename of legacy) problems.push('Remove obsolete exception for ' + filename)
if (problems.length) throw new Error(problems.join('\n'))
