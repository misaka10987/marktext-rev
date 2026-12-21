import { test } from '@playwright/test'
import { _electron } from 'playwright'
import electronPath from 'electron'

const mainEntrypoint = 'dist/electron/main.js'

const launchElectron = async (userArgs: string[] = []) => {
  const executablePath: unknown = electronPath
  if (typeof executablePath !== 'string') throw new Error('Expected the Electron executable path')
  const args = [mainEntrypoint, '--user-data-dir', test.info().outputPath('profile')].concat(userArgs)
  // Keep native window visibility and focus checks working without showing windows on the desktop.
  if (process.platform === 'linux' && process.env.MARKTEXT_E2E_HEADED !== '1') {
    args.push('--ozone-platform=headless')
  }
  const app = await test.step('Launch Electron', () => _electron.launch({
    executablePath,
    args,
    timeout: process.platform === 'darwin' ? 60000 : 30000
  }))
  try {
    const page = await test.step('Wait for the editor before sending file events', async () => {
      const window = await app.firstWindow({ timeout: 10000 })
      await window.locator('.editor-component[contenteditable=true]').waitFor({ timeout: 15000 })
      return window
    })
    return { app, page }
  } catch (error) {
    app.process().kill('SIGKILL')
    throw error
  }
}

export { launchElectron }
