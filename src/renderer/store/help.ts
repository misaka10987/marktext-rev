import type { EditorHistory, EditorWordCount, EditorSearchMatches } from '../editor/contracts'
import { getUniqueId, cloneObj } from '../util'
import type { MarkdownOptions, LineEnding } from 'common/markdown'
import type { OpenOptions } from 'common/ipc'

export interface TabNotification {
  msg: string
  showConfirm: boolean
  style: string
  exclusiveType: string
  action: (status: boolean) => void
}

export interface DocumentData extends MarkdownOptions {
  markdown: string
  filename: string
  pathname: string
  isMixedLineEndings?: boolean
  cursor?: OpenOptions['cursor'] | null
}

export interface DocumentState extends DocumentData {
  id: string
  isSaved: boolean
  cursor: OpenOptions['cursor'] | null
  history: EditorHistory
  wordCount: EditorWordCount
  searchMatches: EditorSearchMatches
  notifications: TabNotification[]
}

/**
 * Default internal markdown document with editor options.
 */
export const defaultFileState: Omit<DocumentState, 'id'> = {
  // Indicates whether there are unsaved changes.
  isSaved: true,
  // Full path to the file or empty. If the value is empty the file doesn't exist on disk.
  pathname: '',
  filename: 'Untitled-1',
  markdown: '',
  encoding: {
    encoding: 'utf8',
    isBom: false
  },
  lineEnding: 'lf', // lf or crlf
  trimTrailingNewline: 3,
  adjustLineEndingOnSave: false, // convert editor buffer (LF) to CRLF when saving
  history: {
    stack: [],
    index: -1
  },
  cursor: null,
  wordCount: {
    paragraph: 0,
    word: 0,
    character: 0,
    all: 0
  },
  searchMatches: {
    index: -1,
    matches: [],
    value: ''
  },
  // Per tab notifications
  notifications: []
}

export const getOptionsFromState = (file: MarkdownOptions) => {
  const { encoding, lineEnding, adjustLineEndingOnSave, trimTrailingNewline } = file
  return { encoding, lineEnding, adjustLineEndingOnSave, trimTrailingNewline }
}

export const getFileStateFromData = (data: DocumentData): DocumentState => {
  const fileState = cloneObj(defaultFileState)
  const {
    markdown,
    filename,
    pathname,
    encoding,
    lineEnding,
    adjustLineEndingOnSave,
    trimTrailingNewline
  } = data
  const id = getUniqueId()

  assertLineEnding(adjustLineEndingOnSave, lineEnding)

  return Object.assign(fileState, {
    id,
    markdown,
    filename,
    pathname,
    encoding,
    lineEnding,
    adjustLineEndingOnSave,
    trimTrailingNewline
  })
}

export const getBlankFileState = (tabs: DocumentState[], defaultEncoding = 'utf8', lineEnding: LineEnding = 'lf', markdown = ''): DocumentState => {
  const fileState = cloneObj(defaultFileState, true)
  let untitleId = Math.max(...tabs.map(f => {
    if (f.pathname === '') {
      return +f.filename.split('-')[1]
    } else {
      return 0
    }
  }), 0)

  const id = getUniqueId()

  // We may pass markdown=null as parameter.
  if (markdown == null) {
    markdown = ''
  }

  fileState.encoding.encoding = defaultEncoding
  return Object.assign(fileState, {
    lineEnding,
    adjustLineEndingOnSave: lineEnding.toLowerCase() === 'crlf',
    id,
    filename: `Untitled-${++untitleId}`,
    markdown
  })
}

export const getSingleFileState = ({ id = getUniqueId(), markdown, filename, pathname, options }: Pick<DocumentData, 'markdown' | 'filename' | 'pathname'> & { id?: string, options: MarkdownOptions }): DocumentState => {
  // TODO(refactor:renderer/editor): Replace this function with `createDocumentState`.

  const fileState = cloneObj(defaultFileState, true)
  const { encoding, lineEnding, adjustLineEndingOnSave, trimTrailingNewline } = options

  assertLineEnding(adjustLineEndingOnSave, lineEnding)

  return Object.assign(fileState, {
    id,
    markdown,
    filename,
    pathname,
    encoding,
    lineEnding,
    adjustLineEndingOnSave,
    trimTrailingNewline
  })
}

/**
 * Creates a internal document from the given document.
 *
 * @param {IMarkdownDocument} markdownDocument Markdown document
 * @param {String} [id] Random identifier
 * @returns {IDocumentState} Returns a document state
 */
export const createDocumentState = (markdownDocument: DocumentData, id = getUniqueId()): DocumentState => {
  const docState = cloneObj(defaultFileState, true)
  const {
    markdown,
    filename,
    pathname,
    encoding,
    lineEnding,
    adjustLineEndingOnSave,
    trimTrailingNewline,
    cursor = null
  } = markdownDocument

  assertLineEnding(adjustLineEndingOnSave, lineEnding)

  return Object.assign(docState, {
    id,
    markdown,
    filename,
    pathname,
    encoding,
    lineEnding,
    cursor,
    adjustLineEndingOnSave,
    trimTrailingNewline
  })
}

const assertLineEnding = (adjustLineEndingOnSave: boolean, lineEnding: string) => {
  lineEnding = lineEnding.toLowerCase()
  if ((adjustLineEndingOnSave && lineEnding !== 'crlf') ||
    (!adjustLineEndingOnSave && lineEnding === 'crlf')) {
    console.error('Assertion failed: Line ending is "CRLF" but document is saved as "LF".')
  }
}
