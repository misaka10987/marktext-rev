import type { OpenOptions } from 'common/ipc'
import type { Heading } from '../util/listToTree'

export interface ImagePathEntry { type: string, file: string }
interface SelectionPoint {
  key: string
  offset: number
  type: string
  block: { text: string, functionType?: string }
}
export interface SelectionChange {
  cursorCoords: { y: number }
  start: SelectionPoint
  end: SelectionPoint
  affiliation: {
    type: string
    functionType?: string
    children: { isLooseListItem: boolean }[]
    isLooseListItem: boolean
    listItemType?: string
    listType?: string
  }[]
}

export interface SearchOptions {
  isSingle?: boolean
  isCaseSensitive?: boolean
  isWholeWord?: boolean
  isRegexp?: boolean
  selectHighlight?: boolean
}

export type EditorHistory = { stack: unknown[], index: number }
export type EditorWordCount = { paragraph: number, word: number, character: number, all: number }
export type EditorSearchMatches = { index: number, matches: unknown[], value: string }

type Cursor = OpenOptions['cursor'] | null
export interface EditorChange {
  markdown: string
  cursor?: Cursor
  history?: EditorHistory
  wordCount?: EditorWordCount
  toc?: Heading[]
}

// A source editor can flush changes after another tab has become active.
export type ContentChange = EditorChange & ({ origin: 'preview' } | { origin: 'source', id: string })

export interface EditorSettings {
  focus: boolean
  theme: string
  fontSize: number
  lineHeight: number
  tabSize: number
  listIndentation: number | 'dfm'
  preferLooseListItem: boolean
  autoPairBracket: boolean
  autoPairMarkdownSyntax: boolean
  autoPairQuote: boolean
  trimUnnecessaryCodeBlockEmptyLines: boolean
  bulletListMarker: string
  orderListDelimiter: string
  codeBlockLineNumbers: boolean
  frontmatterType: string
  superSubScript: boolean
  footnote: boolean
  isHtmlEnabled: boolean
  isGitlabCompatibilityEnabled: boolean
  hideQuickInsertHint: boolean
  hideLinkPopup: boolean
  autoCheck: boolean
  sequenceTheme: string
  spellcheckerEnabled: boolean
}

export interface EditorHost {
  photoCreatorClick(url: string): void
  jumpClick(link: { href: string }): void
  getPathForFile(file: File): string
  imageAction(image: string | File, id?: string, alt?: string): Promise<string>
  imagePathPicker(): Promise<string | null>
  clipboardFilePath(event: ClipboardEvent): string
  imagePathAutoComplete(src: string): Promise<(ImagePathEntry & { iconClass: string, text: string })[]>
}

export interface EditorEvents {
  change: [EditorChange]
  formatClick: [{ event: MouseEvent, formatType: string, data: unknown }]
  selection: [SelectionChange]
  formats: [{ type: string }[]]
  contextMenu: [MouseEvent, SelectionChange]
}

export interface PageDecoration { type: number, left: string, center: string, right: string }
interface HtmlOptions {
  header?: PageDecoration
  footer?: PageDecoration
  headerFooterStyled?: boolean
  title: string
  printOptimization: boolean
  extraCss: string
  toc: string
}

export interface PreviewEditor {
  readonly container: HTMLElement
  on<K extends keyof EditorEvents>(event: K, listener: (...args: EditorEvents[K]) => void): void
  configure(settings: Partial<EditorSettings>): void
  load(markdown: string, cursor?: Cursor): void
  restore(document: { markdown: string, cursor: Cursor, renderCursor: boolean, history?: EditorHistory }): void
  highlightTarget(): Element | null
  headingTarget(slug: string): Element | null
  cursorY(): number
  selectAll(): boolean
  focus(): void
  blur(): void
  hideTools(): void
  undo(): void
  redo(): void
  copyAsHtml(): void
  copyAsMarkdown(): void
  pasteAsPlainText(): void
  insertImage(src: string): void
  invalidateImageCache(): void
  search(value: string, options: SearchOptions): EditorSearchMatches
  replace(value: string, options: SearchOptions): EditorSearchMatches
  find(direction: 'prev' | 'next'): EditorSearchMatches
  replaceWord(selection: SelectionChange, range: Pick<SelectionChange, 'start' | 'end'>, text: string): void
  updateParagraph(type: string): void
  duplicate(): void
  deleteParagraph(): void
  insertParagraph(location: string, outermost?: boolean): void
  format(type: string): void
  createTable(size: { rows: number, columns: number }): void
  getTOC(): Heading[]
  exportStyledHTML(options: HtmlOptions): Promise<string>
  destroy(): void
}

export type EditorFactory = (element: HTMLElement, markdown: string, settings: EditorSettings, host: EditorHost) => PreviewEditor
