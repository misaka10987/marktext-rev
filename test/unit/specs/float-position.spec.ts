import { afterEach, describe, expect, it, vi } from 'vitest'
import { autoUpdate, computePosition, type ComputePositionReturn } from '@floating-ui/dom'
import { positionFloat } from 'muya/lib/ui/baseFloat/position'

vi.mock('@floating-ui/dom', async importOriginal => ({
  ...await importOriginal<typeof import('@floating-ui/dom')>(),
  autoUpdate: vi.fn(),
  computePosition: vi.fn()
}))

const options = { placement: 'bottom-start', offset: 12 } as const
const result: ComputePositionReturn = {
  x: 40, y: 20, strategy: 'fixed', placement: 'top-start', middlewareData: { arrow: { x: 10, centerOffset: 0 } }
}

describe('Muya float positioning', () => {
  afterEach(() => vi.resetAllMocks())

  it('ignores pending work after replacement and removes scroll observers on cleanup', async () => {
    const container = document.createElement('div')
    const box = document.createElement('div')
    const cleanup = vi.fn()
    vi.mocked(autoUpdate).mockImplementation((_anchor, _box, update) => {
      update()
      return cleanup
    })
    let resolveFirst: (value: ComputePositionReturn) => void = () => {}
    vi.mocked(computePosition)
      .mockReturnValueOnce(new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValue(result)
    const reference = { getBoundingClientRect: () => new DOMRect(50, 100, 0, 18) }
    const stop = positionFloat(reference, container, box, options)
    stop()
    const stopNext = positionFloat(reference, container, box, options)
    await Promise.resolve()
    resolveFirst({ ...result, x: 1, placement: 'bottom-start' })
    await Promise.resolve()
    expect(box.dataset.placement).toBe('top-start')
    expect(box.style.left).toBe('40px')
    container.scrollTop = 10
    container.dispatchEvent(new Event('scroll'))
    const anchor = vi.mocked(computePosition).mock.calls[2][0]
    expect(anchor.getBoundingClientRect().top).toBe(90)
    stopNext()
    await Promise.resolve()
    container.dispatchEvent(new Event('scroll'))
    expect(computePosition).toHaveBeenCalledTimes(3)
    expect(cleanup).toHaveBeenCalledTimes(2)
    expect(box.dataset.placement).toBeUndefined()
  })

  it('uses live input elements directly and hides clipped references', async () => {
    const input = document.createElement('input')
    const box = document.createElement('div')
    vi.mocked(autoUpdate).mockReturnValue(() => {})
    vi.mocked(computePosition).mockResolvedValueOnce(result).mockResolvedValueOnce({
      ...result, middlewareData: { hide: { referenceHidden: true } }
    })
    const stop = positionFloat(input, document.body, box, options)
    const [anchor, , update] = vi.mocked(autoUpdate).mock.calls[0]
    expect(anchor).toBe(input)
    await update()
    expect(box.dataset.placement).toBe('top-start')
    await update()
    expect(box.dataset.placement).toBeUndefined()
    stop()
  })
})
