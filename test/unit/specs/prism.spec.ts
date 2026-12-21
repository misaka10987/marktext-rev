import { describe, expect, it } from 'vitest'
import Prism, { loadLanguage } from '../../../src/muya/lib/prism'

describe('Prism grammars', () => {
  it('loads dependencies before registering a grammar', async () => {
    await loadLanguage('cpp')
    expect(Prism.languages.c).to.be.an('object')
    expect(Prism.highlight('int x;', Prism.languages.cpp, 'cpp')).to.include('token keyword')
  })
})
