import { HtmlDiffer } from '@markedjs/html-differ'
import marked from '../../src/muya/lib/parser/marked/index.js'
import { MT_MARKED_OPTIONS } from './config'

export interface Example {
  section: string
  example: number
  markdown: string
  html: string
  shouldFail?: boolean
}

export const differ = new HtmlDiffer({ ignoreSelfClosingSlash: true, ignoreAttributes: ['id', 'class'] })
export const passes = ({ markdown, html }: Example) => {
  const equal = differ.isEqual(removeCustomClass(marked(markdown, MT_MARKED_OPTIONS)), html)
  // v4 returned a Promise, which made every example appear to pass in the old reports.
  if (typeof equal !== 'boolean') throw new TypeError('Expected a synchronous HTML comparison')
  return equal
}

export const removeCustomClass = (html: string) => {
  const customClass = ['indented-code-block', 'fenced-code-block', 'task-list-item']
  customClass.forEach(className => {
    if (html.indexOf(className) > -1) {
      const REG_EXP = new RegExp(`class="${className}"`, 'g')
      const REG_EXP_SIMPLE = new RegExp(className + ' *', 'g')
      html = html.replace(REG_EXP, '')
        .replace(REG_EXP_SIMPLE, '')
    }
  })
  return html
}

export const padding = (str: string, len: number, marker = ' ') => {
  const spaceLen = len - str.length
  let preLen = 0
  let postLen = 0
  if (spaceLen % 2 === 0) {
    preLen = postLen = spaceLen / 2
  } else {
    preLen = (spaceLen - 1) / 2
    postLen = (spaceLen + 1) / 2
  }
  return marker.repeat(preLen) + str + marker.repeat(postLen)
}
