import { renderPreview } from '../editor'

const markdownToHtml = async (markdown: string) => {
  const html = await renderPreview(markdown)
  return `<article class="markdown-body">${html}</article>`
}

export default markdownToHtml
