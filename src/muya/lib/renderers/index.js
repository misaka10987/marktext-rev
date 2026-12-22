const renderers = {
  sequence: () => import('../parser/render/sequence'),
  plantuml: () => import('../parser/render/plantuml'),
  flowchart: () => import('flowchart.js'),
  mermaid: () => import('mermaid')
}

export default async function loadRenderer (name) {
  if (!Object.hasOwn(renderers, name)) {
    throw new Error(`Unknown diagram name ${name}`)
  }
  return (await renderers[name]()).default
}

export async function drawDiagram (target, type, code, sequenceTheme) {
  const renderer = await loadRenderer(type)
  const diagram = renderer.parse(code)
  target.innerHTML = ''
  if (type === 'plantuml') {
    diagram.insertImgElement(target)
  } else {
    diagram.drawSVG(target, type === 'sequence' ? { theme: sequenceTheme } : {})
  }
}
