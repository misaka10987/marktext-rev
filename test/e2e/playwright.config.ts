import { defineConfig } from '@playwright/test'

export default defineConfig({
  // Allow for Electron cold start on Intel macOS plus window setup and cleanup.
  timeout: process.platform === 'darwin' ? 120000 : 60000,
  workers: 1,
  use: {
    headless: false,
    viewport: { width: 1280, height: 720 }
  }
})
