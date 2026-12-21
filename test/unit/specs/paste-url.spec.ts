import { describe, expect, it } from 'vitest'
import pasteCtrl from 'muya/lib/contentState/pasteCtrl'

class ContentState {
  declare standardizeHTML: (html: string) => string
}
pasteCtrl(ContentState)

describe('URL paste', () => {
  const state = new ContentState()
  const url = 'https://example.com/'

  it('unwraps a browser-generated link around a bare URL', () => {
    expect(state.standardizeHTML(`<a href="${url}">${url}</a>`)).toBe(url)
  })

  it('preserves a link with a distinct label', () => {
    const html = `<a href="${url}">Example</a>`
    expect(state.standardizeHTML(html)).toBe(html)
  })
})
