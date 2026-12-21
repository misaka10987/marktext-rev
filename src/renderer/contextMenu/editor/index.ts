import { popup } from '../popup'
import * as contextMenu from './actions'
import { spellingMenu, type Spelling, type Correction } from './spellcheck'

type Point = { key: string, offset: number }

export const showContextMenu = (
  event: MouseEvent,
  { start, end }: { start: Point, end: Point },
  spellchecker: Spelling | null,
  selectedWord: string,
  correction?: Correction
) => {
  const hasSelection = start.key !== end.key || start.offset !== end.offset
  const items: Electron.MenuItemConstructorOptions[] = [
    { label: 'Insert Paragraph Before', id: 'insertParagraphBeforeMenuItem', click: () => contextMenu.insertParagraph('before') },
    { label: 'Insert Paragraph After', id: 'insertParagraphAfterMenuItem', click: () => contextMenu.insertParagraph('after') },
    { type: 'separator' },
    { label: 'Cut', id: 'cutMenuItem', role: 'cut', enabled: hasSelection },
    { label: 'Copy', id: 'copyMenuItem', role: 'copy', enabled: hasSelection },
    { label: 'Paste', id: 'pasteMenuItem', role: 'paste' },
    { type: 'separator' },
    { label: 'Copy As Markdown', id: 'copyAsMarkdownMenuItem', click: contextMenu.copyAsMarkdown, enabled: hasSelection },
    { label: 'Copy As Html', id: 'copyAsHtmlMenuItem', click: contextMenu.copyAsHtml, enabled: hasSelection },
    { label: 'Paste as Plain Text', id: 'pasteAsPlainTextMenuItem', click: contextMenu.pasteAsPlainText }
  ]
  if (spellchecker?.isEnabled) {
    const submenu = spellingMenu(spellchecker, selectedWord, correction)
    items.unshift({ label: 'Spelling...', submenu }, { type: 'separator' })
  }
  popup(event, items)
}
