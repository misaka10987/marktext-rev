import type { Requests, Keybindings } from 'common/ipc'
import type { ElectronApplication, Page } from 'playwright'
import { expect, test } from '@playwright/test'
import { launchElectron } from './helpers'

test.describe('Check Launch MarkText', async () => {
  let app: ElectronApplication
  let page: Page

  test.beforeAll(async () => {
    const { app: electronApp, page: firstPage } = await launchElectron()
    app = electronApp
    page = firstPage
  })

  test.afterAll(async () => {
    await app?.close()
  })

  test('Empty MarkText', async () => {
    await expect(page.locator('[contenteditable=true]').first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => !!(window as Window & { Prism?: { languages: { yaml?: unknown } } }).Prism?.languages.yaml)).toBe(true)
    const title = await page.title()
    expect(/^MarkText|Untitled-1 - MarkText$/.test(title)).toBeTruthy()
  })

  test('Switching themes updates the editor background and restores light mode', async () => {
    const editor = page.locator('.editor-with-tabs')
    const themes = {
      dark: 'rgb(40, 40, 40)',
      graphite: 'rgb(247, 247, 247)',
      'material-dark': 'rgb(52, 57, 63)',
      'one-dark': 'rgb(40, 44, 52)',
      ulysses: 'rgb(243, 243, 243)',
      light: 'rgb(255, 255, 255)'
    }
    for (const [theme, color] of Object.entries(themes)) {
      await app.evaluate(({ BrowserWindow }, theme) => {
        BrowserWindow.getAllWindows()[0].webContents.send('mt::user-preference', { theme })
      }, theme)
      await expect(editor).toHaveCSS('background-color', color)
    }
  })

  test('Keybinding settings round-trip as maps and reject plain objects', async () => {
    const result = await page.evaluate(async () => {
      // biome-ignore lint/style/noCommonJs: Playwright evaluates this callback in Electron's renderer without ESM imports.
      const { ipcRenderer }: typeof import('electron') = window.require('electron')
      const read = (): Promise<ReturnType<Requests['mt::keybinding-get-pref-keybindings']>> => ipcRenderer.invoke('mt::keybinding-get-pref-keybindings')
      const save = (bindings: Keybindings | Record<string, string>): Promise<boolean> => ipcRenderer.invoke('mt::keybinding-save-user-keybindings', bindings)
      const { defaultKeybindings, userKeybindings } = await read()
      try {
        const saved = await save(new Map([['file.save', '']]))
        const rejected = await save({ 'file.save': 'Ctrl+S' })
        const current = await read()
        return [defaultKeybindings.has('file.save'), saved, rejected, current.userKeybindings.get('file.save')]
      } finally {
        await save(userKeybindings)
      }
    })
    expect(result).toEqual([true, true, false, ''])
  })

  test('Preferences renders icons and switches between all categories', async () => {
    const opened = app.waitForEvent('window')
    await app.evaluate(({ ipcMain }) => ipcMain.emit('mt::open-setting-window'))
    const prefs = await opened
    const errors: string[] = []
    prefs.on('pageerror', error => errors.push(error.message))
    const items = prefs.locator('.pref-sidebar .category .item')
    await expect(items).toHaveCount(7)
    const clipped = await items.evaluateAll(nodes => nodes.filter(node => {
      const icon = node.querySelector('svg')?.getBoundingClientRect()
      const shape = node.querySelector('use')?.getBoundingClientRect()
      return !icon || !shape || !shape.width || !shape.height || shape.width > icon.width + 1 || shape.height > icon.height + 1
    }).map(node => node.textContent))
    expect(clipped).toEqual([])

    for (const name of ['Editor', 'Markdown', 'Spelling', 'Theme', 'Image', 'Key Bindings', 'Key Bindings', 'General']) {
      await items.filter({ hasText: name }).click()
      await expect(prefs.locator('.pref-setting h4').first()).toHaveText(name)
      if (name === 'Theme') await expect(prefs.locator('.pref-theme .theme article')).toHaveCount(6)
    }
    expect(errors).toEqual([])
    await prefs.close()
  })
})
