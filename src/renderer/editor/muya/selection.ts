import type { OpenOptions } from 'common/ipc'

type Position = { line: number, ch: number }
const adjustCursor = (cursor: Position, preline: string | undefined, line: string, nextline: string | undefined) => {
  const newCursor = Object.assign({}, { line: cursor.line, ch: cursor.ch })
  // It's need to adjust the cursor when cursor is at begin or end in table row.
  if (/\|[^|]+\|.+\|\s*$/.test(line)) {
    if (/\|\s*:?-+:?\s*\|[:-\s|]+\|\s*$/.test(line)) { // cursor in `| --- | :---: |` :the second line of table
      newCursor.line += 1 // reset the cursor to the next line
      newCursor.ch = (nextline ?? '').indexOf('|') + 1
    } else { // cursor is not at the second line to table
      if (cursor.ch <= line.indexOf('|')) newCursor.ch = line.indexOf('|') + 1
      if (cursor.ch >= line.lastIndexOf('|')) newCursor.ch = line.lastIndexOf('|') - 1
    }
  }

  // Need to adjust the cursor when cursor in the first or last line of code/math block.
  if (/```[\S]*/.test(line) || /^\$\$$/.test(line)) {
    if (typeof nextline === 'string' && /\S/.test(nextline)) {
      newCursor.line += 1
      newCursor.ch = 0
    } else if (typeof preline === 'string' && /\S/.test(preline)) {
      newCursor.line -= 1
      newCursor.ch = preline.length
    }
  }

  // Need to adjust the cursor when cursor at the begin of the list
  if (/[*+-]\s.+/.test(line) && newCursor.ch <= 1) {
    newCursor.ch = 2
  }

  // Need to adjust the cursor when cursor at blank line or in a line contains HTML tag.
  // set the newCursor to null, the new cursor will at the last line of document.
  if (!/\S/.test(line) || /<\/?([a-zA-Z\d-]+)(?=\s|>).*>/.test(line)) {
    return null
  }
  return newCursor
}

// Normalize source positions only when handing a document back to the preview.
export function toPreviewCursor (markdown: string, selection: NonNullable<OpenOptions['cursor']>) {
  const lines = markdown.split('\n')
  const convert = (pos: typeof selection.anchor) =>
    adjustCursor(pos, lines[pos.line - 1], lines[pos.line], lines[pos.line + 1])
  let anchor = convert(selection.anchor)
  let focus = convert(selection.focus)
  if (anchor && focus && anchor.line > focus.line) [anchor, focus] = [focus, anchor]
  return anchor && focus
    ? { anchor, focus, isCollapsed: anchor.line === focus.line && anchor.ch === focus.ch }
    : null
}
