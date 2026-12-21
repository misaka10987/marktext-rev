import { describe, expect, it } from 'vitest'
import { inflateSync } from 'zlib'
import Diagram from 'muya/lib/parser/render/plantuml'

describe('PlantUML encoding', () => {
  it('round-trips UTF-8 diagrams using the PlantUML alphabet and zlib format', () => {
    const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
    const base64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    const source = '@startuml\nAlice -> Bob: 你好 🌍\n@enduml'
    const encoded = Diagram.encode(source)
    const data = Array.from(encoded, char => base64[alphabet.indexOf(char)]).join('')
    expect(inflateSync(Buffer.from(data, 'base64')).toString()).to.equal(source)
  })
})
