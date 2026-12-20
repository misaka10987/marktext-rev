// Only the APIs used here. Remove when upstream packages ship declarations.
declare module 'command-exists' {
  export function sync(command: string): boolean
}
