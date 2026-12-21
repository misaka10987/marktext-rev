import bus from '../../bus'

export const closeThis = (tabId: string) => {
  bus.$emit('TABS::close-this', tabId)
}

export const closeOthers = (tabId: string) => {
  bus.$emit('TABS::close-others', tabId)
}

export const closeSaved = () => {
  bus.$emit('TABS::close-saved')
}

export const closeAll = () => {
  bus.$emit('TABS::close-all')
}

export const rename = (tabId: string) => {
  bus.$emit('TABS::rename', tabId)
}

export const copyPath = (tabId: string) => {
  bus.$emit('TABS::copy-path', tabId)
}

export const showInFolder = (tabId: string) => {
  bus.$emit('TABS::show-in-folder', tabId)
}
