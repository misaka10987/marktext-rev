// Keep non-interactive consumers independent of the editor UI and plugin registry.
import Slugger from 'muya/lib/parser/marked/slugger'
import { escapeHTML as encodeHtml, unescapeHTML as decodeHtml, getImageInfo, wordCount as count } from 'muya/lib/utils'
import type { EditorWordCount } from '../contracts'

export const escapeHTML = (input: string): string => encodeHtml(input)
export const unescapeHTML = (input: string): string => decodeHtml(input)
export const wordCount = (markdown: string): EditorWordCount => count(markdown)
export const resolveImageSource = (src: string): string => getImageInfo(src).src
export const createSlugger = (): { slug(text: string): string } => new Slugger()
