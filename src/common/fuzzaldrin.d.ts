// Shared by image path completion and the Muya emoji picker.
declare module 'fuzzaldrin' {
  export function filter<K extends string, T extends Record<K, string>>(entries: T[], query: string, options: { key: K }): T[]
}
