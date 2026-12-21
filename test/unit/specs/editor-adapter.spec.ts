import { describe, expect, it, vi } from 'vitest'
import defaults from '../../../static/preference.json'
import Muya from 'muya/lib'
import bus, { subscribe } from '@/bus'
import { bindEditorCommands } from '@/editor/commands'
import { createPreviewEditor } from '@/editor'
import { createSlugger, toPreviewCursor, wordCount } from '@/editor/markdown'
import type { EditorHost } from '@/editor/contracts'

const host: EditorHost = {
  photoCreatorClick: vi.fn(),
  jumpClick: vi.fn(),
  getPathForFile: () => '',
  clipboardFilePath: () => '',
  imageAction: async () => '',
  imagePathPicker: async () => null,
  imagePathAutoComplete: async () => []
}

describe('Preview editor integration', () => {
  it('routes commands to a substitute editor and releases only its own handlers', () => {
    const editor = {
      load: vi.fn(), invalidateImageCache: vi.fn(), undo: vi.fn(), redo: vi.fn(),
      format: vi.fn(), blur: vi.fn(), focus: vi.fn(), copyAsMarkdown: vi.fn(),
      copyAsHtml: vi.fn(), pasteAsPlainText: vi.fn(), duplicate: vi.fn(),
      insertParagraph: vi.fn(), deleteParagraph: vi.fn()
    }
    const other = vi.fn()
    const stopOther = subscribe(on => on('undo', other))
    const stop = subscribe(on => bindEditorCommands(on, editor))
    try {
      bus.$emit('file-loaded', { id: 'first', markdown: '# hello', cursor: null })
      bus.$emit('createParagraph', 'createParagraph')
      bus.$emit('undo', 'undo')
      stop()
      bus.$emit('undo', 'undo')
      expect(editor.load).toHaveBeenCalledWith('# hello', null)
      expect(editor.insertParagraph).toHaveBeenCalledWith('after', true)
      expect(editor.undo).toHaveBeenCalledTimes(1)
      expect(other).toHaveBeenCalledTimes(2)
    } finally {
      stop()
      stopOther()
    }
  })

  it('mounts twice without retaining plugins, settings or event subscriptions', () => {
    const off = vi.spyOn(Muya.prototype, 'off')
    const previous = [...Muya.plugins]
    const root = document.createElement('div')
    document.body.append(root)
    try {
      for (let i = 0; i < 2; i++) {
        const element = document.createElement('div')
        root.replaceChildren(element)
        const listener = vi.fn()
        const editor = createPreviewEditor(element, '# Hello', { ...defaults, focus: false }, host)
        try {
          editor.on('selection', listener)
          expect(Muya.plugins).toEqual(previous)
          expect(document.querySelectorAll('.ag-float-wrapper')).toHaveLength(12)
          expect(editor.getTOC()[0]).toMatchObject({ content: 'Hello', lvl: 1 })
          expect(editor.container.getAttribute('spellcheck')).toBe('false')
          editor.configure({ spellcheckerEnabled: true })
          expect(editor.container.getAttribute('spellcheck')).toBe('true')
        } finally {
          editor.destroy()
          editor.destroy()
        }
        expect(off).toHaveBeenCalledWith('selectionChange', listener)
        expect(document.querySelectorAll('.ag-float-wrapper')).toHaveLength(0)
      }
    } finally {
      off.mockRestore()
      root.remove()
    }
  })

  it('keeps source positions intact while adapting list and blank lines for preview', () => {
    const start = { line: 0, ch: 0 }
    const cursor = { anchor: start, focus: start, isCollapsed: true }
    expect(toPreviewCursor('- item', cursor)?.anchor.ch).toBe(2)
    expect(toPreviewCursor('', cursor)).toBeNull()
    expect(start.ch).toBe(0)
    expect(wordCount('hello 世界').word).toBe(3)
    const slugs = createSlugger()
    expect([slugs.slug('Hello'), slugs.slug('Hello')]).toEqual(['hello', 'hello-1'])
  })
})
