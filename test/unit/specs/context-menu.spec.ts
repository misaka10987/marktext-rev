import { beforeEach, expect, it, vi } from 'vitest'
import bus from '@/bus'
import { showContextMenu as editorMenu } from '@/contextMenu/editor'
import { showContextMenu as sidebarMenu } from '@/contextMenu/sideBar'
import { showContextMenu as tabMenu } from '@/contextMenu/tabs'

interface Item {
  id?: string
  label?: string
  enabled?: boolean
  click?: () => void
  submenu?: Item[]
}

const { menus, replaceMisspelling } = vi.hoisted(() => ({
  menus: [] as Item[][],
  replaceMisspelling: vi.fn()
}))
vi.mock('electron-log/node', () => ({ default: { error: vi.fn() } }))
vi.mock('@electron/remote', () => ({
  getCurrentWindow: () => ({}),
  getCurrentWebContents: () => ({ replaceMisspelling }),
  MenuItem: class {
    constructor (options: Item) { Object.assign(this, options) }
  },
  Menu: class {
    items: Item[] = []
    append (item: Item) { this.items.push(item) }
    popup () { menus.push(this.items) }
  }
}))

const event = new MouseEvent('contextmenu')
const start = { key: 'line', offset: 0 }
beforeEach(() => {
  menus.length = 0
  vi.clearAllMocks()
})

it('keeps callbacks bound to the tab that opened each menu', () => {
  const close = vi.fn()
  bus.$on('TABS::close-this', close)
  try {
    tabMenu(event, { id: 'first', pathname: '' })
    tabMenu(event, { id: 'second', pathname: '/second.md' })
    expect(menus.map(items => items.find(item => item.id === 'copyPath')?.enabled)).toEqual([false, true])
    menus[0].find(item => item.id === 'closeThisTab')?.click?.()
    expect(close).toHaveBeenCalledWith('first')
  } finally {
    bus.$off('TABS::close-this', close)
  }
})

it('computes copy and paste availability for each selection and sidebar clipboard', () => {
  editorMenu(event, { start, end: start }, null, '')
  editorMenu(event, { start, end: { ...start, offset: 2 } }, null, '')
  sidebarMenu(event, true)
  sidebarMenu(event, false)
  expect(menus.slice(0, 2).map(items => items.find(item => item.id === 'copyMenuItem')?.enabled)).toEqual([false, true])
  expect(menus.slice(2).map(items => items.find(item => item.id === 'pasteMenuItem')?.enabled)).toEqual([true, false])
})

it('distinguishes no suggestions from a correct word and forwards replacements', () => {
  const checker = {
    isEnabled: true, lang: 'en-US', getAvailableDictionaries: () => ['en-US'],
    addToDictionary: vi.fn(), removeFromDictionary: vi.fn(), ignoreWord: vi.fn()
  }
  const replace = vi.fn()
  const selection = { start, end: start }
  editorMenu(event, selection, checker, 'helo', { suggestions: [], replace })
  editorMenu(event, selection, checker, 'helo', { suggestions: ['hello'], replace })
  editorMenu(event, selection, checker, 'hello')
  menus[0][0].submenu?.find(item => item.label === 'Ignore')?.click?.()
  expect(replaceMisspelling).toHaveBeenCalledWith('helo')
  expect(checker.ignoreWord).toHaveBeenCalledWith('helo')
  menus[1][0].submenu?.find(item => item.label === 'hello')?.click?.()
  expect(replace).toHaveBeenCalledWith('hello')
  expect(menus[2][0].submenu).toContainEqual(expect.objectContaining({ label: 'Remove from Dictionary' }))
})
