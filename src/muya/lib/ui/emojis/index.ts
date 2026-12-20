import { filter } from 'fuzzaldrin'
import { gemoji, type Gemoji } from 'gemoji'
import { CLASS_OR_ID } from '../../config'

type EmojiItem = Omit<Gemoji, 'names'> & { aliases: string[], search: string }
type EmojiGroups = Record<string, EmojiItem[]>

const byAlias = new Map<string, EmojiItem>()
const byCategory: EmojiGroups = {}

for (const { names, ...data } of gemoji) {
  // The picker inserts aliases[0] and searches all aliases and tags.
  const item = { ...data, aliases: names, search: [...names, ...data.tags].join(' ') }
  byCategory[item.category] ??= []
  byCategory[item.category].push(item)
  for (const alias of names) byAlias.set(alias, item)
}

export const validEmoji = (text: string) => byAlias.get(text)

export const checkEditEmoji = (node: Node | null) =>
  node instanceof Element && node.classList.contains(CLASS_OR_ID.AG_EMOJI_MARKED_TEXT) ? node : false

export default class Emoji {
  private readonly cache = new Map<string, EmojiGroups>()

  search (text: string) {
    const cached = this.cache.get(text)
    if (cached) return cached
    const result: EmojiGroups = {}
    for (const [category, items] of Object.entries(byCategory)) {
      const matches = filter(items, text, { key: 'search' })
      if (matches.length) result[category] = matches
    }
    this.cache.set(text, result)
    return result
  }

  destroy () {
    this.cache.clear()
  }
}
