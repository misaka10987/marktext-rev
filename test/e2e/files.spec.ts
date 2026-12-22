import type { ElectronApplication, Page } from 'playwright'
import { expect, test } from '@playwright/test'
import { readFile, writeFile } from 'node:fs/promises'
import { launchElectron } from './helpers'

// Playwright's CDP key events bypass Electron's before-input-event shortcuts.
const shortcut = (app: ElectronApplication, keyCode: string, modifiers: Electron.KeyboardInputEvent['modifiers'] = ['control']) =>
  app.evaluate(({ BrowserWindow }, { keyCode, modifiers }) => {
    const win = BrowserWindow.getAllWindows()[0]
    win.focus()
    for (const type of ['keyDown', 'keyUp'] as const) {
      win.webContents.sendInputEvent({ type, keyCode, modifiers })
    }
  }, { keyCode, modifiers })

const saveShortcut = (app: ElectronApplication) => shortcut(app, 'S', [process.platform === 'darwin' ? 'meta' : 'control'])

const toggleSource = (app: ElectronApplication) => process.platform === 'darwin' ? shortcut(app, 'S', ['meta', 'alt']) : shortcut(app, 'E')

const withEditor = async (run: (app: ElectronApplication, page: Page) => Promise<void>) => {
  const { app, page } = await launchElectron()
  try {
    await run(app, page)
    // Disk writes can finish before the renderer handles the save acknowledgement.
    // Quitting in that gap opens a native save prompt and blocks app.close().
    await expect(page.locator('.tabs-container li.unsaved')).toHaveCount(0)
  } catch (error) {
    // Avoid a save prompt for the temporary file masking the original assertion.
    if (!page.isClosed()) {
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().forEach(win => { win.destroy() }))
    }
    throw error
  } finally {
    await app.close()
  }
}

test('Open a Markdown file and save edits through the File menu', async () => {
  const pathname = test.info().outputPath('sample.md')
  await writeFile(pathname, 'initial text\n')
  await withEditor(async (app, page) => {
    await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
      const win = BrowserWindow.getAllWindows()[0]
      ipcMain.emit('app-open-file-by-id', win.id, file)
    }, pathname)
    const editor = page.locator('[contenteditable=true]').filter({ hasText: 'initial text' }).first()
    await editor.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' updated')
    await expect(editor).toContainText('updated')
    // The DOM updates before Muya commits the edit to the active document.
    const tab = page.locator('.tabs-container li.active')
    await expect(tab).toHaveClass(/unsaved/)
    await app.evaluate(({ BrowserWindow, Menu }) => {
      const win = BrowserWindow.getAllWindows()[0]
      const file = Menu.getApplicationMenu()?.items.find(item => item.label.replace('&', '') === 'File')
      const save = file?.submenu?.items.find(item => item.label === 'Save')
      if (!save) throw new Error('Missing Save menu item')
      save.click(save, win)
    })
    await expect.poll(() => readFile(pathname, 'utf8')).toContain('updated')
  })
})

test('Tab shortcuts restore unsaved edits in the correct document', async () => {
  await withEditor(async (app, page) => {
    const editor = page.locator('[contenteditable=true]').first()
    for (const name of ['first', 'second']) {
      const pathname = test.info().outputPath(name + '.md')
      await writeFile(pathname, name + '\n')
      await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
        ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, file)
      }, pathname)
      await expect(editor).toContainText(name)
      if (name === 'first') {
        await editor.click()
        await page.keyboard.press('End')
        await page.keyboard.insertText(' edited')
        await expect(editor).toContainText('edited')
      }
    }
    await shortcut(app, '1')
    await expect(editor).toContainText('first edited')
    await shortcut(app, '2')
    await expect(editor).toContainText('second')
    await expect(editor).not.toContainText('edited')
    await shortcut(app, '1')
    await expect(editor).toContainText('first edited')
    await saveShortcut(app)
    await expect.poll(() => readFile(test.info().outputPath('first.md'), 'utf8')).toContain('edited')
  })
})

test('Source mode and preview preserve changes in both directions', async () => {
  await withEditor(async (app, page) => {
    const file = test.info().outputPath('sync.md')
    await writeFile(file, 'preview')
    await app.evaluate(({ BrowserWindow, ipcMain }, pathname) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, pathname)
    }, file)
    const preview = page.locator('[contenteditable=true]').first()
    await expect(preview).toContainText('preview')
    await preview.click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' change')
    await toggleSource(app)
    const source = page.locator('.source-code')
    await expect(source).toContainText('preview change')
    await source.getByText('preview change').first().click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' from source')
    await expect(source).toContainText('from source')
    await toggleSource(app)
    await expect(source).toHaveCount(0)
    await expect(preview).toContainText('from source')
    await expect(preview).toContainText('change')
    await saveShortcut(app)
    await expect.poll(() => readFile(file, 'utf8')).toContain('from source')
    expect(await readFile(file, 'utf8')).toContain('change')
  })
})

test('Word count stays inside the editor when the sidebar collapses', async () => {
  test.skip(process.platform === 'darwin', 'macOS uses the right toolbar')
  await withEditor(async (app, page) => {
    await app.evaluate(({ BrowserWindow }) => {
      const { webContents } = BrowserWindow.getAllWindows()[0]
      webContents.send('mt::user-preference', { titleBarStyle: 'custom' })
      webContents.send('mt::set-view-layout', { showSideBar: true })
    })
    const counter = page.locator('.left-toolbar .word-count')
    const sidebar = page.locator('.side-bar')
    await expect(counter).toBeVisible()
    await expect(sidebar).toBeVisible()
    const files = sidebar.locator('.left-column li').first()
    for (const expanded of [true, false]) {
      if (await sidebar.locator('.right-column').isVisible() !== expanded) await files.click()
      await expect(sidebar.locator('.right-column')).toBeVisible({ visible: expanded })
      const bounds = await sidebar.boundingBox()
      const counterBounds = await counter.boundingBox()
      if (!bounds || !counterBounds) throw new Error('Sidebar or word counter is hidden')
      expect(counterBounds.x).toBeGreaterThanOrEqual(bounds.x + bounds.width)
    }
  })
})

test('Source edits survive a fast tab switch without leaking undo across files', async () => {
  await withEditor(async (app, page) => {
    for (const name of ['alpha', 'beta']) {
      const file = test.info().outputPath(name + '.md')
      await writeFile(file, name)
      await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
        ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, path)
      }, file)
      await expect(page.locator('[contenteditable=true]').first()).toContainText(name)
    }
    await toggleSource(app)
    const source = page.locator('.source-code')
    await expect(source).toContainText('beta')
    await source.getByText('beta').first().click()
    await page.keyboard.press('End')
    await page.keyboard.insertText(' 中文')
    await expect(page.locator('li.active.unsaved')).toHaveCount(1, { timeout: 800 })
    await shortcut(app, '1')
    await expect(source).toContainText('alpha')
    await page.keyboard.press('ControlOrMeta+z')
    await expect(source).toContainText('alpha')
    await expect(source).not.toContainText('beta')
    await shortcut(app, '2')
    await expect(source).toContainText('beta 中文')
    await saveShortcut(app)
    await expect.poll(() => readFile(test.info().outputPath('beta.md'), 'utf8')).toContain('beta 中文')
    expect(await readFile(test.info().outputPath('alpha.md'), 'utf8')).toBe('alpha')
  })
})

test('Source mode scrolls long documents and accepts composition after theme and direction changes', async () => {
  await withEditor(async (app, page) => {
    const file = test.info().outputPath('long.md')
    await writeFile(file, 'first\n' + 'line\n'.repeat(2000) + 'last')
    await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, path)
    }, file)
    await expect(page.locator('[contenteditable=true]').first()).toContainText('last')
    await toggleSource(app)
    const content = page.locator('.source-code [contenteditable=true]')
    await expect(content).toBeVisible()
    await content.focus()
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home')
    await expect(content).toContainText('first')
    await expect(content).not.toContainText('last')
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowDown' : 'Control+End')
    await expect(content).toContainText('last')
    await expect(content).not.toContainText('first')
    for (const [theme, textDirection] of [['dark', 'rtl'], ['light', 'ltr']]) {
      await app.evaluate(({ BrowserWindow }, settings) => {
        BrowserWindow.getAllWindows()[0].webContents.send('mt::user-preference', settings)
      }, { theme, textDirection })
      await expect(content).toHaveCSS('direction', textDirection)
      const color = await content.evaluate(el => getComputedStyle(el).color)
      await expect(content).toHaveCSS('caret-color', color)
      await expect(page.locator('.editor-with-tabs')).toHaveCSS('background-color',
        theme === 'dark' ? 'rgb(40, 40, 40)' : 'rgb(255, 255, 255)')
    }
    const session = await page.context().newCDPSession(page)
    await session.send('Input.imeSetComposition', { text: 'zhong', selectionStart: 5, selectionEnd: 5 })
    await session.send('Input.insertText', { text: '中' })
    await session.detach()
    await expect(content).toContainText('last中')
    await saveShortcut(app)
    await expect.poll(() => readFile(file, 'utf8')).toContain('last中')
    await expect(page.locator('li.active.unsaved')).toHaveCount(0)
  })
})

test('Emoji preview resolves old and new aliases without rewriting the source', async () => {
  const file = test.info().outputPath('emoji.md')
  const markdown = ':thumbsup: :melting_face: :unknown_muya_name:'
  await writeFile(file, markdown)
  await withEditor(async (app, page) => {
    await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, path)
    }, file)
    const preview = page.locator('.editor-component')
    await expect(preview.locator('[data-emoji="👍"]')).toHaveText('thumbsup')
    await expect(preview.locator('[data-emoji="🫠"]')).toHaveText('melting_face')
    await expect(preview.locator('[data-emoji]')).toHaveCount(2)
    await toggleSource(app)
    await expect(page.locator('.source-code')).toContainText(markdown)
  })
})

test('Quick insert follows the editor, resizes and closes without leaving an active popup', async () => {
  await withEditor(async (app, page) => {
    const file = test.info().outputPath('popup.md')
    await writeFile(file, 'start\n\n' + 'paragraph\n\n'.repeat(70) + 'end')
    await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, path)
    }, file)
    const editor = page.locator('.editor-component')
    await expect(editor).toContainText('start')
    // Select a known paragraph instead of relying on OS-specific document navigation.
    const openAt = async (text: string) => {
      const target = editor.getByText(text, { exact: true }).last()
      await target.evaluate(el => el.scrollIntoView({ block: 'center' }))
      await target.selectText()
      await page.keyboard.insertText('@')
    }
    await openAt('start')
    const box = page.locator('.ag-float-wrapper:has(.ag-quick-insert)')
    await expect(box).toHaveAttribute('data-placement', 'bottom-start')
    await expect(box).toHaveCSS('opacity', '1')
    await expect(box.locator('.ag-popper-arrow')).toBeInViewport()
    const initial = await box.boundingBox()
    if (!initial) throw new Error('Quick insert menu is hidden')
    await page.keyboard.insertText('table')
    await expect.poll(async () => (await box.boundingBox())?.height).toBeLessThan(initial.height)
    await editor.evaluate(el => { el.scrollTop += 12 })
    await expect.poll(async () => (await box.boundingBox())?.y).toBeCloseTo(initial.y - 12, 0)
    await editor.evaluate(el => { el.scrollTop += 55 })
    await expect(box).toBeHidden()
    await expect(box).not.toHaveAttribute('data-placement')
    await openAt('end')
    await expect(box).toHaveAttribute('data-placement', 'top-start')
    await expect(box).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
    await saveShortcut(app)
    await expect.poll(() => readFile(file, 'utf8')).toContain('@table')
  })
})

test('Selection toolbar is positioned and dismisses on Escape', async () => {
  await withEditor(async (app, page) => {
    const file = test.info().outputPath('selection.md')
    await writeFile(file, 'select these words')
    await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, path)
    }, file)
    const editor = page.locator('.editor-component')
    await expect(editor).toContainText('select these words')
    await editor.getByText('select these words', { exact: true }).last().dblclick({ position: { x: 12, y: 8 } })
    const box = page.locator('.ag-format-picker-container')
    await expect(box).toHaveAttribute('data-placement', /^(top|bottom)$/)
    await expect(box).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(box).toBeHidden()
  })
})

test('Image selector positions its input near the right edge in RTL mode', async () => {
  await withEditor(async (app, page) => {
    const file = test.info().outputPath('image.md')
    await writeFile(file, '![photo]()\n\ntext')
    await app.evaluate(({ BrowserWindow, ipcMain }, path) => {
      const win = BrowserWindow.getAllWindows()[0]
      win.webContents.send('mt::user-preference', { textDirection: 'rtl' })
      ipcMain.emit('app-open-file-by-id', win.id, path)
    }, file)
    const editor = page.locator('.editor-component')
    await expect(editor).toHaveCSS('direction', 'rtl')
    await editor.locator('.ag-empty-image').click({ timeout: 5000 })
    const box = page.locator('.ag-image-selector-wrapper')
    await expect(box).toHaveAttribute('data-placement', /^(top|bottom)$/)
    await expect(box.locator('input.src')).toBeFocused()
    await expect(box).toBeInViewport({ ratio: 1 })
    await page.mouse.click(8, 60)
    await expect(box).toBeHidden()
  })
})

test('Table row and column menus hide list markers', async () => {
  const pathname = test.info().outputPath('table.md')
  // Match Muya’s minimum column width so normalization cannot trigger a save prompt on exit.
  await writeFile(pathname, '| Foo | Bar |\n| --- | --- |\n| one | two |\n')
  await withEditor(async (app, page) => {
    await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, file)
    }, pathname)
    const table = page.locator('[contenteditable=true] table').first()
    for (const [side, label] of [['left', 'Insert Row Above'], ['bottom', 'Insert Column Left']]) {
      await table.locator('td').first().click()
      await table.locator('.ag-drag-handler.' + side).first().click()
      const items = page.locator('.ag-table-bar-tools li')
      await expect(items.first()).toHaveText(label)
      await expect(items.first()).toBeVisible()
      for (const item of await items.all()) {
        await expect(item).toHaveCSS('list-style-type', 'none')
      }
      await page.keyboard.press('Escape')
    }
  })
})

test('Right-clicking a file tab builds a native menu for the owning window', async () => {
  const pathname = test.info().outputPath('context-menu.md')
  await writeFile(pathname, 'Menu test\n')
  await withEditor(async (app, page) => {
    const first = test.info().outputPath('first.md')
    await writeFile(first, 'First file')
    await app.evaluate(({ BrowserWindow, ipcMain }, file) => {
      ipcMain.emit('app-open-file-by-id', BrowserWindow.getAllWindows()[0].id, file)
    }, first)
    await expect(page.locator('[contenteditable=true]').first()).toContainText('First file')
    const result = await app.evaluateHandle(({ BrowserWindow, Menu, ipcMain }, file) => {
      const win = BrowserWindow.getAllWindows()[0]
      ipcMain.emit('app-open-file-by-id', win.id, file)
      const snapshot: { owner?: boolean, copyPath?: boolean, close?: string } = {}
      // Inspect real Electron items without opening a blocking OS menu.
      const popup = Menu.prototype.popup
      Menu.prototype.popup = function (options) {
        Menu.prototype.popup = popup
        snapshot.owner = options?.window === win
        snapshot.copyPath = this.getMenuItemById('copyPath')?.enabled
        snapshot.close = this.getMenuItemById('closeThisTab')?.label
      }
      return snapshot
    }, pathname)
    const tab = page.locator('.tabs-container li.active').filter({ hasText: 'context-menu.md' })
    await tab.click({ button: 'right' })
    await expect.poll(() => result.jsonValue()).toEqual({ owner: true, copyPath: true, close: 'Close' })
  })
})
