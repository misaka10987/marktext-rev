import { getCurrentWindow, Menu, MenuItem } from '@electron/remote'

export function popup (event: MouseEvent, items: Electron.MenuItemConstructorOptions[]) {
  const menu = new Menu()
  for (const item of items) menu.append(new MenuItem(item))
  menu.popup({ window: getCurrentWindow(), x: event.clientX, y: event.clientY })
}
