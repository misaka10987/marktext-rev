import { describe, expect, it } from 'vitest'
import { getEncodingName } from 'common/encoding'
import { hasMarkdownExtension, isChildOfDirectory } from 'common/filesystem/paths'
import EnvPaths from 'common/envPaths'
import path from 'path'

describe('Shared utilities', () => {
  it('preserves unknown encoding names and appends the BOM suffix', () => {
    expect(getEncodingName({ encoding: 'utf8', isBom: true })).to.equal('UTF-8 with BOM')
    expect(getEncodingName({ encoding: 'custom' })).to.equal('custom')
  })

  it('matches Markdown extensions case-insensitively and rejects missing names', () => {
    expect(hasMarkdownExtension('notes.MD')).to.equal(true)
    expect(hasMarkdownExtension(null)).to.equal(false)
  })

  it('preserves the empty relative path for identical directories', () => {
    expect(isChildOfDirectory('notes', 'notes')).to.equal('')
  })

  it('resolves the preferences file under the user data directory', () => {
    expect(new EnvPaths('profile').preferencesFilePath).to.equal(path.join('profile', 'preference.json'))
  })
})
