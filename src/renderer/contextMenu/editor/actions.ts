import bus from '../../bus'

export const copyAsMarkdown = () => {
  bus.$emit('copyAsMarkdown', 'copyAsMarkdown')
}

export const copyAsHtml = () => {
  bus.$emit('copyAsHtml', 'copyAsHtml')
}

export const pasteAsPlainText = () => {
  bus.$emit('pasteAsPlainText', 'pasteAsPlainText')
}

export const insertParagraph = (location: 'before' | 'after') => {
  bus.$emit('insertParagraph', location)
}
