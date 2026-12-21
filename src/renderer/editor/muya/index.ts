import Muya from 'muya/lib'
import TablePicker from 'muya/lib/ui/tablePicker'
import QuickInsert from 'muya/lib/ui/quickInsert'
import CodePicker from 'muya/lib/ui/codePicker'
import EmojiPicker from 'muya/lib/ui/emojiPicker'
import ImagePathPicker from 'muya/lib/ui/imagePicker'
import ImageSelector from 'muya/lib/ui/imageSelector'
import ImageToolbar from 'muya/lib/ui/imageToolbar'
import Transformer from 'muya/lib/ui/transformer'
import FormatPicker from 'muya/lib/ui/formatPicker'
import LinkTools from 'muya/lib/ui/linkTools'
import FootnoteTool from 'muya/lib/ui/footnoteTool'
import TableBarTools from 'muya/lib/ui/tableTools'
import FrontMenu from 'muya/lib/ui/frontMenu'
import 'muya/themes/default.css'
import type { EditorFactory, EditorEvents, EditorSettings } from '../contracts'

// Muya reads a process-wide registry synchronously in its constructor.
// Keep host callbacks scoped to this instance, including on construction failure.
const mount: EditorFactory = (element, markdown, settings, host) => {
  const { photoCreatorClick, jumpClick, ...callbacks } = host
  const previous = Muya.plugins.length
  let engine: Muya
  try {
    Muya.use(TablePicker)
    Muya.use(QuickInsert)
    Muya.use(CodePicker)
    Muya.use(EmojiPicker)
    Muya.use(ImagePathPicker)
    Muya.use(ImageSelector, {
      unsplashAccessKey: process.env.UNSPLASH_ACCESS_KEY,
      photoCreatorClick
    })
    Muya.use(Transformer)
    Muya.use(ImageToolbar)
    Muya.use(FormatPicker)
    Muya.use(FrontMenu)
    Muya.use(LinkTools, {
      jumpClick
    })
    Muya.use(FootnoteTool)
    Muya.use(TableBarTools)
    engine = new Muya(element, { markdown, ...optionsFor(settings), ...callbacks })
  } finally {
    Muya.plugins.length = previous
  }

  const emptySearch = () => ({ index: -1, matches: [], value: '' })
  const subscriptions: (() => void)[] = []
  let destroyed = false
  return {
    container: engine.container,
    on (event, listener) {
      if (destroyed) return
      const name = eventNames[event]
      engine.on(name, listener)
      subscriptions.push(() => engine.off(name, listener))
    },
    configure (changes) {
      const { focus, tabSize, listIndentation, fontSize, lineHeight, ...rest } = changes
      if (focus !== undefined) engine.setFocusMode(focus)
      if (tabSize !== undefined) engine.setTabSize(tabSize)
      if (listIndentation !== undefined) engine.setListIndentation(listIndentation)
      if (fontSize !== undefined || lineHeight !== undefined) engine.setFont({ fontSize, lineHeight })
      if (Object.keys(rest).length) engine.setOptions(optionsFor(rest), renderKeys.some(key => key in rest))
    },
    load (text, cursor) {
      engine.clearHistory()
      if (cursor) engine.setMarkdown(text, cursor, true)
      else engine.setMarkdown(text)
    },
    restore ({ markdown, history, cursor, renderCursor }) {
      if (history) engine.setHistory(history)
      if (typeof markdown === 'string') engine.setMarkdown(markdown, cursor, renderCursor)
      else if (cursor) engine.setCursor(cursor)
    },
    highlightTarget: () => engine.container.querySelector('.ag-highlight'),
    headingTarget: slug => engine.container.querySelector('#' + CSS.escape(slug)),
    cursorY: () => engine.getSelection().cursorCoords.y,
    selectAll () {
      if (!engine.hasFocus() && !engine.contentState.selectedTableCells) return false
      engine.selectAll()
      return true
    },
    focus: () => engine.focus(),
    blur: () => engine.blur(false, true),
    hideTools: () => engine.hideAllFloatTools(),
    undo: () => engine.undo(),
    redo: () => engine.redo(),
    copyAsHtml: () => engine.copyAsHtml(),
    copyAsMarkdown: () => engine.copyAsMarkdown(),
    pasteAsPlainText: () => engine.pasteAsPlainText(),
    insertImage: src => engine.insertImage({ src }),
    invalidateImageCache: () => engine.invalidateImageCache(),
    search: (value, options) => engine.search(value, options) ?? emptySearch(),
    replace: (value, options) => engine.replace(value, options) ?? emptySearch(),
    find: direction => engine.find(direction) ?? emptySearch(),
    replaceWord: (selection, range, text) => engine.replaceWordInline(selection, range, text, true),
    updateParagraph: type => engine.updateParagraph(type),
    duplicate: () => engine.duplicate(),
    deleteParagraph: () => engine.deleteParagraph(),
    insertParagraph: (location, outermost) => engine.insertParagraph(location, '', outermost),
    format: type => engine.format(type),
    createTable: size => engine.createTable(size),
    getTOC: () => engine.getTOC(),
    exportStyledHTML: options => engine.exportStyledHTML(options),
    destroy () {
      if (destroyed) return
      destroyed = true
      for (const unsubscribe of subscriptions) unsubscribe()
      engine.destroy()
    }
  }
}

const eventNames: Record<keyof EditorEvents, string> = {
  change: 'change',
  formatClick: 'format-click',
  selection: 'selectionChange',
  formats: 'selectionFormats',
  contextMenu: 'contextmenu'
}

const renderKeys: (keyof EditorSettings)[] = [
  'theme', 'sequenceTheme', 'superSubScript', 'footnote', 'isHtmlEnabled',
  'isGitlabCompatibilityEnabled', 'codeBlockLineNumbers'
]

function optionsFor ({ focus, theme, isHtmlEnabled, spellcheckerEnabled, ...rest }: Partial<EditorSettings>) {
  const dark = theme && /dark/i.test(theme)
  return {
    ...rest,
    ...(focus !== undefined && { focusMode: focus }),
    ...(isHtmlEnabled !== undefined && { disableHtml: !isHtmlEnabled }),
    ...(spellcheckerEnabled !== undefined && { spellcheckEnabled: spellcheckerEnabled }),
    ...(theme !== undefined && { mermaidTheme: dark ? 'dark' : 'default', vegaTheme: dark ? 'dark' : 'latimes' })
  }
}

export { mount as createPreviewEditor }
