import { popup } from '../popup'
import * as contextMenu from './actions'
import type { DocumentState } from '@/store/help'

export const showContextMenu = (event: MouseEvent, { id, pathname }: Pick<DocumentState, 'id' | 'pathname'>) => {
  popup(event, [
    { label: 'Close', id: 'closeThisTab', click: () => contextMenu.closeThis(id) },
    { label: 'Close others', id: 'closeOtherTabs', click: () => contextMenu.closeOthers(id) },
    { label: 'Close saved tabs', id: 'closeSavedTabs', click: contextMenu.closeSaved },
    { label: 'Close all tabs', id: 'closeAllTabs', click: contextMenu.closeAll },
    { type: 'separator' },
    { label: 'Rename', id: 'renameFile', click: () => contextMenu.rename(id), enabled: !!pathname },
    { label: 'Copy path', id: 'copyPath', click: () => contextMenu.copyPath(id), enabled: !!pathname },
    { label: 'Show in folder', id: 'showInFolder', click: () => contextMenu.showInFolder(id), enabled: !!pathname }
  ])
}
