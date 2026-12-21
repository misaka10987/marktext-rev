import ExportHtml from 'muya/lib/utils/exportHtml'

export const renderPreview = async (markdown: string): Promise<string> =>
  new ExportHtml(markdown).renderHtml()
