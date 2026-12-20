import { positionFloat } from './position'
import { noop } from '../../utils'
import { EVENT_KEYS } from '../../config'
import './index.css'

const defaultOptions = () => ({
  placement: 'bottom-start',
  offset: 12,
  showArrow: true
})

class BaseFloat {
  constructor (muya, name, options = {}) {
    this.name = name
    this.muya = muya
    this.options = Object.assign({}, defaultOptions(), options)
    this.status = false
    this.floatBox = null
    this.container = null
    this.stopPositioning = noop
    this.lastScrollTop = null
    this.cb = noop
    this.init()
  }

  init () {
    const { showArrow } = this.options
    const floatBox = document.createElement('div')
    const container = document.createElement('div')
    // Use to remember whick float container is shown.
    container.classList.add(this.name)
    container.classList.add('ag-float-container')
    floatBox.classList.add('ag-float-wrapper')

    if (showArrow) {
      const arrow = document.createElement('div')
      arrow.classList.add('ag-popper-arrow')
      floatBox.appendChild(arrow)
    }

    floatBox.appendChild(container)
    floatBox.hidden = true
    document.body.appendChild(floatBox)
    this.floatBox = floatBox
    this.container = container
  }

  listen () {
    const { eventCenter, container } = this.muya
    const { floatBox } = this
    const keydownHandler = event => {
      if (event.key === EVENT_KEYS.Escape) {
        this.hide()
      }
    }
    const scrollHandler = event => {
      if (this.status && Math.abs(event.target.scrollTop - this.lastScrollTop) > 50) {
        this.hide()
      }
    }

    eventCenter.attachDOMEvent(document, 'click', this.hide.bind(this))
    eventCenter.attachDOMEvent(floatBox, 'click', event => {
      event.stopPropagation()
      event.preventDefault()
    })
    eventCenter.attachDOMEvent(container, 'keydown', keydownHandler)
    eventCenter.attachDOMEvent(container, 'scroll', scrollHandler)
  }

  hide () {
    const { eventCenter } = this.muya
    if (!this.status) return
    this.status = false
    this.stopPositioning()
    this.stopPositioning = noop
    this.floatBox.hidden = true
    this.cb = noop
    eventCenter.dispatch('muya-float', this, false)
    this.lastScrollTop = null
  }

  show (reference, cb = noop) {
    const { floatBox } = this
    const { eventCenter } = this.muya
    if (!floatBox.isConnected) return
    this.stopPositioning()
    this.cb = cb
    floatBox.hidden = false
    this.lastScrollTop = this.muya.container.scrollTop
    this.stopPositioning = positionFloat(reference, this.muya.container, floatBox, this.options)
    this.status = true
    eventCenter.dispatch('muya-float', this, true)
  }

  destroy () {
    this.hide()
    this.floatBox.remove()
  }
}

export default BaseFloat
