import { getCurrentWebContents } from '@electron/remote'
import log from 'electron-log/node'
import bus from '@/bus'
import { getLanguageName } from '@/spellchecker/languageMap'
import type { SpellChecker } from '@/spellchecker'

export type Spelling = Pick<SpellChecker, 'isEnabled' | 'lang' | 'getAvailableDictionaries' |
  'addToDictionary' | 'ignoreWord' | 'removeFromDictionary'>

export interface Correction {
  suggestions: string[]
  replace(word: string): void
}

export const spellingMenu = (spellchecker: Spelling, selectedWord: string, correction?: Correction) => {
  const spellingSubmenu: Electron.MenuItemConstructorOptions[] = []

  // Change language menu entries
  const currentLanguage = spellchecker.lang
  const availableDictionaries = spellchecker.getAvailableDictionaries()
  const availableDictionariesSubmenu: Electron.MenuItemConstructorOptions[] = []
  for (const dict of availableDictionaries) {
    availableDictionariesSubmenu.push({
      label: getLanguageName(dict) || dict,
      enabled: dict !== currentLanguage,
      click () {
        bus.$emit('switch-spellchecker-language', dict)
      }
    })
  }

  spellingSubmenu.push({
    label: 'Change Language...',
    submenu: availableDictionariesSubmenu
  })

  spellingSubmenu.push({ type: 'separator' })

  // A misspelled word may have no suggestions.
  if (selectedWord && correction) {
    spellingSubmenu.push({
      label: 'Add to Dictionary',
      click () {
        // NOTE: Need to notify Chromium to invalidate the spelling underline.
        getCurrentWebContents().replaceMisspelling(selectedWord)
        spellchecker.addToDictionary(selectedWord)
          .catch((error: unknown) => {
            log.error(`Error while adding "${selectedWord}" to dictionary.`)
            log.error(error)
          })
      }
    })
    // Ignore word for current runtime for all languages.
    spellingSubmenu.push({
      label: 'Ignore',
      click () {
        // NOTE: Need to notify Chromium to invalidate the spelling underline.
        getCurrentWebContents().replaceMisspelling(selectedWord)
        spellchecker.ignoreWord(selectedWord)
      }
    })

    if (correction.suggestions.length > 0) {
      spellingSubmenu.push({ type: 'separator' })
      for (const word of correction.suggestions) {
        spellingSubmenu.push({
          label: word,
          click () {
            correction.replace(word)
          }
        })
      }
    }
  } else {
    spellingSubmenu.push({
      label: 'Remove from Dictionary',
      // NOTE: We cannot validate that the word is inside the user dictionary.
      enabled: !!selectedWord && selectedWord.length >= 2,
      click () {
        // NOTE: Need to notify Chromium to invalidate the spelling underline.
        getCurrentWebContents().replaceMisspelling(selectedWord)
        spellchecker.removeFromDictionary(selectedWord)
          .catch((error: unknown) => {
            log.error(`Error while removing "${selectedWord}" from dictionary.`)
            log.error(error)
          })
      }
    })
  }
  return spellingSubmenu
}
