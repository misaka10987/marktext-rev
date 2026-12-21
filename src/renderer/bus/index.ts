import type { SearchOptions } from '../editor/contracts'
import Vue from 'vue'
import type { Command } from '../store/commandCenter'
import type { DocumentState } from '../store/help'

export type LoadedFile = Pick<DocumentState, 'id' | 'markdown' | 'cursor'>

export interface ImageAction { id: string, result: string, alt: string }

export interface Events {
  'editor-blur': []
  'editor-focus': []
  'scroll-to-header': [string]
  'find-action': ['prev' | 'next']
  'image-action': [ImageAction]
  'insert-image': [string]
  'image-uploaded': [string, string]
  'switch-spellchecker-language': [string]
  importDialog: [boolean]
  searchValue: [string, SearchOptions]
  replaceValue: [string, SearchOptions]
  export: [import('../util/pdf').ExportStyle]
  'TABS::close-this': [string]
  'TABS::close-others': [string]
  'TABS::close-saved': [string]
  'TABS::close-all': [string]
  'TABS::rename': [string]
  'TABS::copy-path': [string]
  'TABS::show-in-folder': [string]
  'find': [string]
  'findNext': [string]
  'findPrev': [string]
  'replace': [string]
  'undo': [string]
  'redo': [string]
  'duplicate': [string]
  'selectAll': [string]
  'findInFolder': [string]
  'copyAsHtml': ['copyAsHtml']
  'copyAsMarkdown': ['copyAsMarkdown']
  'pasteAsPlainText': ['pasteAsPlainText']
  'insertParagraph': [string]
  'createParagraph': [string]
  'deleteParagraph': [string]
  'file-loaded': [Omit<LoadedFile, 'cursor'> & Partial<Pick<LoadedFile, 'cursor'>>]
  'file-changed': [LoadedFile & { renderCursor: boolean, history?: DocumentState['history'] }]
  'view:toggle-view-entry': ['focus' | 'typewriter' | 'sourceCode']
  'view:toggle-view-layout-entry': ['showSideBar' | 'showTabBar']
  'cmd::register-command': [Command]
  'cmd::sort-commands': []
  'cmd::execute': [string]
  'SIDEBAR::new': ['file' | 'directory']
  'SIDEBAR::copy-cut': ['cut' | 'copy']
  'SIDEBAR::show-in-folder': []
  'SIDEBAR::show-new-input': []
  'SIDEBAR::show-rename-input': []
  'SIDEBAR::paste': []
  'SIDEBAR::rename': []
  'SIDEBAR::remove': []
  'show-command-palette': []
  'invalidate-image-cache': []
  'print-service-clearup': []
  'screenshot-captured': []
  aboutDialog: []
  tweetDialog: []
  rename: []
  showExportDialog: [string]
  paragraph: [string]
  format: [string]
}

interface EventBus {
  $emit<K extends keyof Events>(event: K, ...args: Events[K]): void
  $on<K extends keyof Events>(event: K, handler: (...args: Events[K]) => void): void
  $off<K extends keyof Events>(event: K, handler?: (...args: Events[K]) => void): void
}

const bus: EventBus = new Vue()
export default bus

// Pair every subscription with the same callback when a view is unmounted.
export function subscribe (register: (on: EventBus['$on']) => void): () => void {
  const cleanup: (() => void)[] = []
  register((event, handler) => {
    bus.$on(event, handler)
    cleanup.push(() => bus.$off(event, handler))
  })
  return () => {
    for (const off of cleanup.splice(0)) off()
  }
}
