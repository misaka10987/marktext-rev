import { expect, it } from 'vitest'
import Muya from 'muya/lib'
import TablePicker from 'muya/lib/ui/tablePicker'
import QuickInsert from 'muya/lib/ui/quickInsert'
import CodePicker from 'muya/lib/ui/codePicker'
import EmojiPicker from 'muya/lib/ui/emojiPicker'
import ImagePathPicker from 'muya/lib/ui/imagePicker'
import ImageSelector from 'muya/lib/ui/imageSelector'
import ImageToolbar from 'muya/lib/ui/imageToolbar'
import FormatPicker from 'muya/lib/ui/formatPicker'
import FrontMenu from 'muya/lib/ui/frontMenu'
import LinkTools from 'muya/lib/ui/linkTools'
import FootnoteTool from 'muya/lib/ui/footnoteTool'
import TableBarTools from 'muya/lib/ui/tableTools'

it('removes all floating plugins when the editor is destroyed', () => {
  const plugins = [
    TablePicker, QuickInsert, CodePicker, EmojiPicker, ImagePathPicker, ImageSelector,
    ImageToolbar, FormatPicker, FrontMenu, LinkTools, FootnoteTool, TableBarTools
  ]
  const root = document.createElement('div')
  const container = document.createElement('div')
  root.append(container)
  document.body.append(root)
  const previous = Muya.plugins
  Muya.plugins = []
  try {
    for (const plugin of plugins) Muya.use(plugin)
    const editor = new Muya(container, { markdown: 'hello' })
    expect(document.querySelectorAll('.ag-float-wrapper[hidden]')).toHaveLength(plugins.length)
    editor.destroy()
    expect(document.querySelectorAll('.ag-float-wrapper')).toHaveLength(0)
  } finally {
    Muya.plugins = previous
    root.remove()
  }
})
