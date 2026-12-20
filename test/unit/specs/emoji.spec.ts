import { describe, expect, it, vi } from 'vitest'
import { gemoji } from 'gemoji'
import Emoji, { validEmoji } from 'muya/lib/ui/emojis'
import ExportHtml from 'muya/lib/utils/exportHtml'

describe('Muya emoji data', () => {
  it('indexes all names and keeps the primary alias used by the picker', () => {
    for (const { emoji, names } of gemoji) {
      for (const alias of names) {
        const item = validEmoji(alias)
        expect(item?.emoji).toBe(emoji)
        expect(item?.aliases[0]).toBe(names[0])
      }
    }
    expect(validEmoji('thumbsup')).toBe(validEmoji('+1'))
    expect(validEmoji('constructor')).toBeUndefined()
  })

  it('groups picker results by category and matches tags as well as aliases', () => {
    const picker = new Emoji()
    const face = validEmoji('grinning')
    expect(picker.search('happy')['Smileys & Emotion']).toContain(face)
    expect(picker.search('melting_face')['Smileys & Emotion']).toContain(validEmoji('melting_face'))
    picker.destroy()
  })

  it('exports aliases and leaves unknown names and inline code intact', async () => {
    const exporter = new ExportHtml(':thumbsup: :melting_face: :unknown_muya_name: `:smile:`', undefined)
    vi.spyOn(exporter, 'renderMermaid').mockResolvedValue(undefined)
    vi.spyOn(exporter, 'renderDiagram').mockResolvedValue(undefined)
    const html = await exporter.renderHtml(undefined)
    expect(html).toContain('👍 🫠 :unknown_muya_name:')
    expect(html).toContain('<code>:smile:</code>')
  })
})
