import type { Events } from '../bus'
import type { PreviewEditor } from './contracts'

type Subscribe = <K extends keyof Events>(event: K, handler: (...args: Events[K]) => void) => void
type Commands = Pick<PreviewEditor,
  'load' | 'invalidateImageCache' | 'undo' | 'redo' | 'format' | 'blur' | 'focus' |
  'copyAsMarkdown' | 'copyAsHtml' | 'pasteAsPlainText' | 'duplicate' | 'insertParagraph' | 'deleteParagraph'>

// Commands that require no view state or native dialogs.
export function bindEditorCommands (on: Subscribe, editor: Commands) {
  on('file-loaded', ({ markdown, cursor }) => editor.load(markdown, cursor))
  on('invalidate-image-cache', () => editor.invalidateImageCache())
  on('undo', () => editor.undo())
  on('redo', () => editor.redo())
  on('format', type => editor.format(type))
  on('editor-blur', () => editor.blur())
  on('editor-focus', () => editor.focus())
  on('copyAsMarkdown', () => editor.copyAsMarkdown())
  on('copyAsHtml', () => editor.copyAsHtml())
  on('pasteAsPlainText', () => editor.pasteAsPlainText())
  on('duplicate', () => editor.duplicate())
  on('createParagraph', () => editor.insertParagraph('after', true))
  on('deleteParagraph', () => editor.deleteParagraph())
  on('insertParagraph', location => editor.insertParagraph(location))
}
