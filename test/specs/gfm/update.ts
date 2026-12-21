// This file is copy from https://github.com/markedjs/marked/blob/master/test/specs/gfm/getSpecs.js
// And for custom use.
import { passes, type Example } from '../help.ts'
import { writeResult } from '../commonMark/update.ts'
import * as cheerio from 'cheerio'
import fs from 'fs'
import path from 'path'

const getSpecs = () => {
  return fetch('https://github.github.com/gfm/')
    .then(res => {
      if (!res.ok) throw new Error(`GFM returned HTTP ${res.status}`)
      return res.text()
    })
    .then(html => cheerio.load(html))
    .then($ => {
      const version = $('.version').text().match(/\d+\.\d+/)?.[0]
      if (!version) {
        throw new Error('No version found')
      }
      const specs: Example[] = []
      $('.extension').each((i, ext) => {
        const section = $('.definition', ext).text().trim().replace(/^\d+\.\d+(.*?) \(extension\)[\s\S]*$/, '$1')
        $('.example', ext).each((j, exa) => {
          const id = $(exa).attr('id')?.match(/\d+/)
          if (!id) throw new Error('Missing example number')
          const example = Number(id[0])
          const markdown = $('.language-markdown', exa).text().trim()
          const html = $('.language-html', exa).text().trim()
          specs.push({
            section,
            html,
            markdown,
            example
          })
        })
      })

      if (!specs.length) throw new Error('No GFM examples found')
      return { version, specs }
    })
}

export const updateGfm = async () => {
  const { version, specs } = await getSpecs()
  specs.forEach(spec => {
    if (!passes(spec)) {
      spec.shouldFail = true
    }
  })
  fs.writeFileSync(path.resolve(import.meta.dirname, `./gfm.${version}.json`), JSON.stringify(specs, null, 2) + '\n')
  writeResult(version, specs, 'gfm')
}
