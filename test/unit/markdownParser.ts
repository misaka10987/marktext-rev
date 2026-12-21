import ContentState from 'muya/lib/contentState'
import EventCenter from 'muya/lib/eventHandler/event'
import ExportMarkdown from 'muya/lib/utils/exportMarkdown'
import { MUYA_DEFAULT_OPTION } from 'muya/lib/config'

// Muya installs Markdown methods on the prototype at runtime.
class ParserState extends ContentState {
  declare importMarkdown: (source: string) => void
}

// The JS constructor infers a numeric default but also handles DFM and fallback strings.
export type Indentation = number | 'dfm' | 'tab'
const Exporter = ExportMarkdown as new (blocks: ReturnType<ContentState['getBlocks']>, indent?: Indentation) => ExportMarkdown

export function roundTrip (markdown: string, options: { endOfLine?: string, listIndentation?: Indentation }) {
  const settings = { ...MUYA_DEFAULT_OPTION, ...options }
  const ctx = { options: settings, eventCenter: new EventCenter() }
  const contentState = new ParserState(ctx, settings)
  Object.assign(ctx, { contentState })
  // Parser tests have no mounted view for asynchronous highlighting.
  contentState.render = () => {}
  contentState.importMarkdown(markdown)
  return new Exporter(contentState.getBlocks(), options.listIndentation).generate()
}
