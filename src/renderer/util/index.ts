export const delay = (time: number) => {
  let timerId: ReturnType<typeof setTimeout>
  let rejectFn: (() => void) | undefined
  const p = Object.assign(new Promise<void>((resolve, reject) => {
    rejectFn = reject
    timerId = setTimeout(() => {
      rejectFn = undefined
      resolve()
    }, time)
  }), { cancel () {} })

  p.cancel = () => {
    clearTimeout(timerId)
    rejectFn?.()
    rejectFn = undefined
  }
  return p
}

const ID_PREFEX = 'mt-'
let id = 0

export const serialize = function (params: Record<string, string>) {
  return Object.keys(params).map(key => `${key}=${encodeURI(params[key])}`).join('&')
}

export const merge = function (...args: object[]) {
  return Object.assign({}, ...args)
}

export const dataURItoBlob = function (dataURI: string) {
  const data = dataURI.split(';base64,')
  const byte = window.atob(data[1])
  const mime = data[0].split(':')[1]
  const ab = new ArrayBuffer(byte.length)
  const ia = new Uint8Array(ab)
  const len = byte.length
  for (let i = 0; i < len; i++) {
    ia[i] = byte.charCodeAt(i)
  }
  return new window.Blob([ab], { type: mime })
}

export const animatedScrollTo = function (element: HTMLElement, to: number, duration: number, callback?: () => void) {
  const start = element.scrollTop
  const change = to - start
  const animationStart = Date.now()

  // Prevent animation on small steps or duration is 0
  if (Math.abs(change) <= 6 || duration === 0) {
    element.scrollTop = to
    return
  }

  const easeInOutQuad = function (t: number, b: number, c: number, d: number) {
    t /= d / 2
    if (t < 1) return (c / 2) * t * t + b
    t--
    return (-c / 2) * (t * (t - 2) - 1) + b
  }

  const animateScroll = function () {
    const now = Date.now()
    const val = Math.floor(easeInOutQuad(now - animationStart, start, change, duration))

    element.scrollTop = val

    if (now > animationStart + duration) {
      element.scrollTop = to
      if (callback) {
        callback()
      }
    } else {
      requestAnimationFrame(animateScroll)
    }
  }

  requestAnimationFrame(animateScroll)
}

export const getUniqueId = () => {
  return `${ID_PREFEX}${id++}`
}

export const hasKeys = (obj: object) => Object.keys(obj).length > 0

/**
 * Clone an object as a shallow or deep copy.
 *
 * @param {*} obj Object to clone
 * @param {Boolean} deepCopy Create a shallow (false) or deep copy (true)
 */
export const cloneObj = <T extends object>(obj: T, deepCopy = true): T => {
  return deepCopy ? JSON.parse(JSON.stringify(obj)) : Object.assign({}, obj)
}

export const isOsx = process.platform === 'darwin'
export const isWindows = process.platform === 'win32'
export const isLinux = process.platform === 'linux'
