import { arrow, autoUpdate, computePosition, flip, hide, offset, shift, size, type Placement, type ReferenceElement } from '@floating-ui/dom'

interface FloatOptions {
  placement: Placement
  offset: number
}

// Muya passes viewport snapshots for selections and live elements for inputs.
function anchorFor (reference: ReferenceElement, container: HTMLElement): ReferenceElement {
  if (reference instanceof Element || reference.contextElement) return reference
  const { scrollLeft, scrollTop } = container
  return {
    contextElement: container,
    getBoundingClientRect () {
      const rect = reference.getBoundingClientRect()
      return new DOMRect(rect.left + scrollLeft - container.scrollLeft,
        rect.top + scrollTop - container.scrollTop, rect.width, rect.height)
    }
  }
}

export function positionFloat (reference: ReferenceElement, container: HTMLElement, box: HTMLElement, options: FloatOptions) {
  const anchor = anchorFor(reference, container)
  const tip = box.querySelector<HTMLElement>('.ag-popper-arrow')
  let revision = 0
  const update = async () => {
    const request = ++revision
    const { x, y, placement, middlewareData } = await computePosition(anchor, box, {
      placement: options.placement,
      strategy: 'fixed',
      middleware: [
        offset(options.offset), flip({ padding: 5 }), shift({ padding: 5 }),
        size({
          padding: 5,
          apply ({ availableHeight }) {
            if (request === revision) {
              box.style.setProperty('--ag-float-height', Math.max(0, Math.floor(availableHeight)) + 'px')
            }
          }
        }),
        tip && arrow({ element: tip, padding: 4 }), hide()
      ]
    })
    if (request !== revision) return
    if (middlewareData.hide?.referenceHidden) {
      delete box.dataset.placement
      return
    }
    box.style.left = x + 'px'
    box.style.top = y + 'px'
    box.dataset.placement = placement
    if (tip && middlewareData.arrow) {
      const { x, y } = middlewareData.arrow
      tip.style.left = x == null ? '' : x + 'px'
      tip.style.top = y == null ? '' : y + 'px'
    }
  }

  const cleanup = autoUpdate(anchor, box, update)
  // The editor itself scrolls, whereas autoUpdate observes the anchor's ancestors.
  if (anchor !== reference) container.addEventListener('scroll', update)
  return () => {
    revision++
    cleanup()
    box.style.removeProperty('--ag-float-height')
    container.removeEventListener('scroll', update)
    delete box.dataset.placement
  }
}
