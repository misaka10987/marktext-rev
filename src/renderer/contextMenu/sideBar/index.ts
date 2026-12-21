import { popup } from '../popup'
import * as contextMenu from './actions'

export const showContextMenu = (event: MouseEvent, hasPathCache: boolean) => {
  popup(event, [
    { label: 'New File', id: 'newFileMenuItem', click: contextMenu.newFile },
    { label: 'New Directory', id: 'newDirectoryMenuItem', click: contextMenu.newDirectory },
    { type: 'separator' },
    { label: 'Copy', id: 'copyMenuItem', click: contextMenu.copy },
    { label: 'Cut', id: 'cutMenuItem', click: contextMenu.cut },
    { label: 'Paste', id: 'pasteMenuItem', click: contextMenu.paste, enabled: hasPathCache },
    { type: 'separator' },
    { label: 'Rename', id: 'renameMenuItem', click: contextMenu.rename },
    { label: 'Move To Trash', id: 'deleteMenuItem', click: contextMenu.remove },
    { type: 'separator' },
    { label: 'Show In Folder', id: 'showInFolderMenuItem', click: contextMenu.showInFolder }
  ])
}
