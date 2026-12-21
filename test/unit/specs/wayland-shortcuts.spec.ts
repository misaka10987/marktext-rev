import { EventEmitter } from 'events'
import { afterEach, expect, it, vi } from 'vitest'
import { registerEditorShortcuts } from '@/util/editorShortcuts'
import Keybindings, { parseMenu, type MenuTemplate } from '../../../src/main/keyboard/shortcutHandler'
import { keyboardLayoutMonitor } from '../../../src/main/keyboard'
import linux from '../../../src/main/keyboard/keybindingsLinux'

vi.mock('electron', () => ({ Menu: { getApplicationMenu: () => ({ getMenuItemById: () => ({ enabled: false }) }) } }))
vi.mock('electron-log', () => ({ default: {} }))
vi.mock('common/filesystem', () => ({}))
vi.mock('../../../src/main/keyboard/index', () => ({
  keyboardLayoutMonitor: { addListener: vi.fn(), removeListener: vi.fn() },
  getKeyboardInfo: () => ({ layout: { name: 'us' }, keymap: { KeyS: { value: 's' } } })
}))
afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

const setup = () => {
  vi.stubEnv('XDG_SESSION_TYPE', 'wayland')
  const target = new EventTarget()
  const ipc = new EventEmitter()
  const contents = Object.assign(new EventEmitter(), { mainFrame: {}, ipc: new EventEmitter() })
  Object.assign(contents, { send: (channel: string, ...args: unknown[]) => ipc.emit(channel, {}, ...args) })
  Object.assign(ipc, { send: (channel: string, index: number) => contents.ipc.emit(channel, { senderFrame: contents.mainFrame }, index) })
  registerEditorShortcuts(ipc as Electron.IpcRenderer, target as Window)
  const menu: (MenuTemplate & { click: ReturnType<typeof vi.fn> })[] = [linux.get('file.save'), linux.get('format.strong'), 'Alt+Shift+J', 'F3', 'Ctrl+Tab', 'Ctrl+I']
    .map(accelerator => ({ accelerator, click: vi.fn() }))
  menu[5].id = 'disabled'
  Keybindings.prototype.registerKeyHandlers({ webContents: contents } as Electron.BrowserWindow, parseMenu(menu) ?? [])
  contents.emit('did-finish-load')
  const press = (key: string, code: string, options: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { cancelable: true, ctrlKey: true, key, code, ...options })
    target.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { contents, menu, press }
}

it.skipIf(process.platform !== 'linux')('dispatches menu and custom shortcuts once after reload', () => {
  const { contents, menu, press } = setup()
  expect(contents.listenerCount('before-input-event')).toBe(0)
  expect(menu.every(item => item.registerAccelerator === false)).toBe(true)
  contents.emit('did-finish-load')
  expect(press('s', 'KeyS')).toBe(true)
  expect(press('s', 'KeyS', { repeat: true })).toBe(true)
  expect(press('b', 'KeyB')).toBe(true)
  expect(press('J', 'KeyJ', { ctrlKey: false, altKey: true, shiftKey: true })).toBe(true)
  expect(press('F3', 'F3', { ctrlKey: false })).toBe(true)
  expect(press('Tab', 'Tab')).toBe(true)
  press('i', 'KeyI')
  expect(menu.map(item => item.click.mock.calls.length)).toEqual([1, 1, 1, 1, 1, 0])
  contents.emit('destroyed')
  expect(keyboardLayoutMonitor.removeListener).toHaveBeenCalledWith(vi.mocked(keyboardLayoutMonitor.addListener).mock.calls[0][0])
})

it.skipIf(process.platform !== 'linux')('leaves composition and direct punctuation alone after shortcuts', () => {
  const { press, menu } = setup()
  for (const key of ['s', 'b']) {
    const code = 'Key' + key.toUpperCase()
    press(key, code)
    expect(press('，', 'Comma', { ctrlKey: false })).toBe(false)
    expect(press(key, code, { isComposing: true })).toBe(false)
    expect(press(key, code, { keyCode: 229 })).toBe(false)
    expect(press(key, code, { ctrlKey: false })).toBe(false)
  }
  expect(menu.slice(0, 2).map(item => item.click.mock.calls.length)).toEqual([1, 1])
})

it('keeps main-process registration on X11', () => {
  vi.stubEnv('XDG_SESSION_TYPE', 'x11')
  const contents = new EventEmitter()
  const item: MenuTemplate = { accelerator: 'Ctrl+B', click: vi.fn() }
  Keybindings.prototype.registerKeyHandlers({ webContents: contents } as Electron.BrowserWindow, parseMenu([item]) ?? [])
  expect(item.registerAccelerator).toBeUndefined()
  expect(contents.listenerCount('before-input-event')).toBe(1)
})

it.skipIf(process.platform !== 'linux')('rejects dispatch from other frames and unknown bindings', () => {
  const { contents, menu } = setup()
  contents.ipc.emit('mt::editor-shortcut', { senderFrame: {} }, 0)
  for (const index of [-1, '0', 100]) {
    contents.ipc.emit('mt::editor-shortcut', { senderFrame: contents.mainFrame }, index)
  }
  expect(menu[0].click).not.toHaveBeenCalled()
})
