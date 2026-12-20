import { describe, expect, it } from 'vitest'
import { Text } from '@codemirror/state'
import { createSourceEditor, imageChange, offsetAt, positionAt } from '@/sourceEditor'

describe('source editor', () => {
  it('round-trips UTF-16 offsets including empty and trailing lines', () => {
    for (const doc of [Text.empty, Text.of(['中文😀', '', 'abc', ''])]) {
      for (let i = 0; i <= doc.length; i++) {
        expect(offsetAt(doc, positionAt(doc, i))).toBe(i)
      }
      expect(offsetAt(doc, { line: -1, ch: -5 })).toBe(0)
      expect(offsetAt(doc, { line: 200, ch: 100 })).toBe(doc.length)
    }
  })

  it('preserves reversed selections and maps them through a local image update', () => {
    const updates: boolean[] = []
    const editor = createSourceEditor(document.createElement('div'), changed => updates.push(changed))
    try {
      const line = '![a](one) ![b](two(2)) end'
      const cursor = { anchor: { line: 1, ch: 2 }, focus: { line: 0, ch: line.length } }
      editor.load(line + '\n中文', cursor)
      expect(editor.cursor()).toMatchObject(cursor)
      expect(updates).toEqual([])
      editor.replaceImage('b', '图', 'x')
      const changed = '![a](one) ![图](x) end'
      expect(editor.markdown()).toBe(changed + '\n中文')
      expect(editor.cursor()).toMatchObject({ anchor: cursor.anchor, focus: { line: 0, ch: changed.length } })
      editor.replaceImage('b', 'missing', 'y')
      expect(updates).toEqual([true])
    } finally {
      editor.destroy()
    }
  })

  it('ignores deleted and incomplete placeholders', () => {
    expect(imageChange('![other](a)', 'id', '', '')).toBeNull()
    expect(imageChange('![id](a\nb)', 'id', '', '')).toBeNull()
  })
})
