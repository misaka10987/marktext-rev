import { describe, expect, it } from 'vitest'
import { roundTrip } from '../markdownParser'
import * as templates from '../markdown'

const defaultOptions = { endOfLine: 'lf' }
const defaultOptionsCrlf = Object.assign({}, defaultOptions, { endOfLine: 'crlf' })

const verifyMarkdown = (markdown: string, options: typeof defaultOptions) => {
  const exportedMarkdown = roundTrip(markdown, options)
  expect(exportedMarkdown).to.equal(markdown)
}

describe('Muya parser', () => {
  it('preserves emoji aliases, unknown names and literal Unicode in Markdown', () => {
    verifyMarkdown(':thumbsup: :+1: :melting_face: :not_a_real_name: 👩‍💻\n', defaultOptions)
  })
  it('Basic Text Formatting', () => {
    verifyMarkdown(templates.BasicTextFormattingTemplate(), defaultOptions)
  })
  it('Blockquotes', () => {
    verifyMarkdown(templates.BlockquotesTemplate(), defaultOptions)
  })
  it('Code Blocks', () => {
    verifyMarkdown(templates.CodeBlocksTemplate(), defaultOptions)
  })
  it('Escapes', () => {
    verifyMarkdown(templates.EscapesTemplate(), defaultOptions)
  })
  it('Headings', () => {
    verifyMarkdown(templates.HeadingsTemplate(), defaultOptions)
  })
  it('Images', () => {
    verifyMarkdown(templates.ImagesTemplate(), defaultOptions)
  })
  it('Links', () => {
    verifyMarkdown(templates.LinksTemplate(), defaultOptions)
  })
  it('Lists', () => {
    verifyMarkdown(templates.ListsTemplate(), defaultOptions)
  })
  it('GFM - Basic Text Formatting', () => {
    verifyMarkdown(templates.GfmBasicTextFormattingTemplate(), defaultOptions)
  })
  it('GFM - Lists', () => {
    verifyMarkdown(templates.GfmListsTemplate(), defaultOptions)
  })
  it('GFM - Tables', () => {
    verifyMarkdown(templates.GfmTablesTemplate(), defaultOptions)
  })
})

describe('Muya parser (CRLF)', () => {
  it('Basic Text Formatting', () => {
    verifyMarkdown(templates.BasicTextFormattingTemplate(), defaultOptionsCrlf)
  })
  it('Blockquotes', () => {
    verifyMarkdown(templates.BlockquotesTemplate(), defaultOptionsCrlf)
  })
  it('Code Blocks', () => {
    verifyMarkdown(templates.CodeBlocksTemplate(), defaultOptionsCrlf)
  })
  it('Escapes', () => {
    verifyMarkdown(templates.EscapesTemplate(), defaultOptionsCrlf)
  })
  it('Headings', () => {
    verifyMarkdown(templates.HeadingsTemplate(), defaultOptionsCrlf)
  })
  it('Images', () => {
    verifyMarkdown(templates.ImagesTemplate(), defaultOptionsCrlf)
  })
  it('Links', () => {
    verifyMarkdown(templates.LinksTemplate(), defaultOptionsCrlf)
  })
  it('Lists', () => {
    verifyMarkdown(templates.ListsTemplate(), defaultOptionsCrlf)
  })
  it('GFM - Basic Text Formatting', () => {
    verifyMarkdown(templates.GfmBasicTextFormattingTemplate(), defaultOptionsCrlf)
  })
  it('GFM - Lists', () => {
    verifyMarkdown(templates.GfmListsTemplate(), defaultOptionsCrlf)
  })
  it('GFM - Tables', () => {
    verifyMarkdown(templates.GfmTablesTemplate(), defaultOptionsCrlf)
  })
})
