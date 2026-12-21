import { readFileSync, readdirSync } from 'node:fs'
import { posix } from 'node:path'
import { expect, it } from 'vitest'

it('keeps Muya imports inside the renderer adapter', () => {
  const violations: string[] = []
  const imports = /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g
  for (const path of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    const file = path.replaceAll('\\', '/')
    if (!/\.(?:[jt]sx?|vue|css|less|scss)$/.test(file)) continue
    if (/^(?:muya|renderer\/editor\/muya)\//.test(file)) continue

    for (const [, specifier] of readFileSync('src/' + path, 'utf8').matchAll(imports)) {
      const target = specifier.startsWith('.')
        ? posix.join(posix.dirname(file), specifier)
        : specifier.replace(/^@\//, 'renderer/')
      const internal = /^renderer\/editor\/muya(?:\/|$)/.test(target)
      if (/^muya(?:\/|$)/.test(target) || (internal && !file.startsWith('renderer/editor/'))) {
        violations.push(`${file} imports ${specifier}`)
      }
    }
  }
  expect(violations).toEqual([])
})
