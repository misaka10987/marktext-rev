import { EditorState, type Text } from '@codemirror/state'
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab, selectAll } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'

const sourceStyle = HighlightStyle.define([
  { tag: tags.heading, color: 'var(--themeColor)', fontWeight: 'bold' },
  { tag: tags.strong, fontWeight: 'bold' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  { tag: [tags.link, tags.url], color: 'var(--themeColor)', textDecoration: 'underline' },
  { tag: [tags.comment, tags.quote, tags.processingInstruction], color: 'var(--editorColor60)' },
  { tag: [tags.monospace, tags.string], color: 'var(--sourceCodeColor)' }
])

type Position = { line: number, ch: number }
type Cursor = { anchor: Position, focus: Position }

export function offsetAt (doc: Text, position: Position) {
  const line = doc.line(Math.max(1, Math.min(doc.lines, position.line + 1)))
  return line.from + Math.max(0, Math.min(position.ch, line.length))
}

export function positionAt (doc: Text, offset: number) {
  const line = doc.lineAt(offset)
  return { line: line.number - 1, ch: offset - line.from }
}

export function imageChange (text: string, id: string, alt: string, result: string) {
  const prefix = '![' + id + ']('
  const from = text.indexOf(prefix)
  if (from < 0) return null
  let depth = 1
  for (let i = from + prefix.length; i < text.length && text[i] !== '\n'; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === '(') depth++
    else if (text[i] === ')' && --depth === 0) {
      return { from, to: i + 1, insert: '![' + alt + '](' + result + ')' }
    }
  }
  return null
}

export function createSourceEditor (parent: HTMLElement, onUpdate: (changed: boolean) => void) {
  const extensions = [
    markdown({ base: markdownLanguage }),
    syntaxHighlighting(sourceStyle),
    history(),
    keymap.of([...defaultKeymap, ...historyKeymap, indentWithTab]),
    lineNumbers({ formatNumber: n => n === 1 || n % 10 === 0 ? String(n) : '' }),
    highlightActiveLine(), highlightActiveLineGutter(), EditorView.lineWrapping,
    EditorView.updateListener.of(update => {
      if (update.docChanged || update.selectionSet) onUpdate(update.docChanged)
    })
  ]
  const view = new EditorView({ parent })
  return {
    load (markdown: string, cursor?: Cursor | null) {
      // A fresh state keeps undo and redo local to the loaded file.
      const doc = EditorState.create({ doc: markdown }).doc
      const selection = cursor?.anchor && cursor.focus
        ? { anchor: offsetAt(doc, cursor.anchor), head: offsetAt(doc, cursor.focus) }
        : { anchor: doc.length }
      view.setState(EditorState.create({ doc, selection, extensions }))
      view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head) })
      view.focus()
    },
    cursor () {
      const { doc, selection } = view.state
      const { anchor, head, empty } = selection.main
      return {
        anchor: positionAt(doc, anchor), focus: positionAt(doc, head), isCollapsed: empty
      }
    },
    markdown: () => view.state.doc.toString(),
    replaceImage (id: string, alt: string, result: string) {
      const changes = imageChange(view.state.doc.toString(), id, alt, result)
      if (changes) view.dispatch({ changes })
    },
    selectAll: () => view.hasFocus && selectAll(view),
    destroy: () => view.destroy()
  }
}
