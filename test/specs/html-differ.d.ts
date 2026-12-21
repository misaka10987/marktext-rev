// Remove when @markedjs/html-differ publishes its own declarations.
declare module '@markedjs/html-differ' {
  export class HtmlDiffer {
    constructor(options: { ignoreSelfClosingSlash: boolean, ignoreAttributes: string[] })
    isEqual(actual: string, expected: string): boolean
  }
}
