import { useId, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { linkedLemma, lookupSense, sampleLinkLabels } from './dictionary'
import { displayWord, type Sense } from './sense'

type Node = { id: string; label: string; level: number; available: boolean }
type Edge = { parent: string; child: string }
type Point = { x: number; y: number }
type Transform = Point & { scale: number }

const nodeWidth = 176
const nodeHeight = 76
const gap = 24
const levelHeight = 144
const defaultTransform = { x: 0, y: 0, scale: 1 }

function addNeighbors(nodes: Map<string, Node>, edges: Map<string, Edge>, node: Node, sense: Sense) {
  for (const [ids, direction] of [[sense.hypernyms, -1], [sense.hyponyms, 1]] as const) {
    for (const id of ids) {
      const lemma = linkedLemma(sense, id)
      if (!nodes.has(id)) nodes.set(id, {
        id, label: displayWord(lemma ?? id), level: node.level + direction, available: Boolean(lemma),
      })
      const [parent, child] = direction === -1 ? [id, node.id] : [node.id, id]
      edges.set(`${parent}:${child}`, { parent, child })
    }
  }
}

function initialGraph(sense: Sense) {
  const selected = { id: sense.name, label: displayWord(sense.lemma), level: 0, available: true }
  const nodes = new Map([[selected.id, selected]])
  const edges = new Map<string, Edge>()
  addNeighbors(nodes, edges, selected, sense)
  return { nodes, edges, expanded: new Set([selected.id]) }
}

function layout(nodes: Iterable<Node>, centerId: string) {
  const rows = new Map<number, Node[]>()
  for (const node of nodes) {
    const row = rows.get(node.level) ?? []
    row.push(node)
    rows.set(node.level, row)
  }
  const points = new Map<string, Point>()
  for (const [level, row] of rows) {
    row.forEach((node, index) => points.set(node.id, {
      x: (index - (row.length - 1) / 2) * (nodeWidth + gap),
      y: level * levelHeight,
    }))
  }
  const selected = points.get(centerId)!
  for (const point of points.values()) {
    if (point !== selected) point.x -= selected.x
  }
  selected.x = 0
  return points
}

function center(points: Iterable<Point>): Point {
  const active = [...points]
  return active.length === 1 ? active[0] : {
    x: (active[0].x + active[1].x) / 2, y: (active[0].y + active[1].y) / 2,
  }
}

function distance(points: Iterable<Point>) {
  const [a, b] = points
  return b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1
}

export function InteractiveGraph({ sense, open }: { sense: Sense; open: (id: string) => void }) {
  const [graph, setGraph] = useState(() => initialGraph(sense))
  const [transform, setTransform] = useState(defaultTransform)
  const [loading, setLoading] = useState(new Set<string>())
  const [message, setMessage] = useState('')
  const viewport = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const arrow = useId()
  const points = layout(graph.nodes.values(), sense.name)

  async function expand(node: Node) {
    setLoading(ids => new Set(ids).add(node.id))
    setMessage('')
    try {
      const record = await lookupSense(node.id)
      if (!record) {
        setMessage(`${node.id} is unavailable.`)
        return
      }
      const associated = await sampleLinkLabels(record)
      setGraph(previous => {
        const nodes = new Map(previous.nodes)
        const edges = new Map(previous.edges)
        addNeighbors(nodes, edges, node, associated)
        return { nodes, edges, expanded: new Set(previous.expanded).add(node.id) }
      })
    } catch {
      setMessage(`Could not expand ${node.id}. Try again.`)
    } finally {
      setLoading(ids => {
        const remaining = new Set(ids)
        remaining.delete(node.id)
        return remaining
      })
    }
  }

  function zoom(factor: number) {
    setTransform(current => ({ ...current, scale: Math.min(2.5, Math.max(0.025, current.scale * factor)) }))
  }

  function fit() {
    const box = viewport.current!.getBoundingClientRect()
    const coordinates = [...points.values()]
    const left = Math.min(...coordinates.map(point => point.x)) - nodeWidth / 2
    const right = Math.max(...coordinates.map(point => point.x)) + nodeWidth / 2
    const top = Math.min(...coordinates.map(point => point.y)) - nodeHeight / 2
    const bottom = Math.max(...coordinates.map(point => point.y)) + nodeHeight / 2
    const scale = Math.min(1, (box.width - gap) / (right - left), (box.height - gap) / (bottom - top))
    setTransform({ x: -(left + right) * scale / 2, y: -(top + bottom) * scale / 2, scale })
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest('button') || event.button !== 0 || pointers.current.size >= 2) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = pointers.current
    if (!active.has(event.pointerId)) return
    const prior = center(active.values())
    const priorDistance = distance(active.values())
    active.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const next = center(active.values())
    const factor = distance(active.values()) / priorDistance
    const box = event.currentTarget.getBoundingClientRect()
    const anchor = { x: prior.x - box.left - box.width / 2, y: prior.y - box.top - box.height / 2 }
    setTransform(current => {
      const scale = Math.min(2.5, Math.max(0.025, current.scale * factor))
      const ratio = scale / current.scale
      return {
        x: anchor.x + (current.x - anchor.x) * ratio + next.x - prior.x,
        y: anchor.y + (current.y - anchor.y) * ratio + next.y - prior.y,
        scale,
      }
    })
  }

  function reveal(event: FocusEvent<HTMLElement>) {
    if (!event.target.matches(':focus-visible')) return
    const clip = viewport.current!.getBoundingClientRect()
    const target = event.currentTarget.getBoundingClientRect()
    if (target.left < clip.left || target.right > clip.right || target.top < clip.top || target.bottom > clip.bottom) {
      setTransform(current => ({ ...current,
        x: current.x + (clip.left + clip.right - target.left - target.right) / 2,
        y: current.y + (clip.top + clip.bottom - target.top - target.bottom) / 2,
      }))
    }
  }

  return <div className="mt-4">
    <p className="mb-2 text-sm text-stone-600">Arrows point from broader to narrower senses.</p>
    <div className="mb-2 flex flex-wrap gap-2">
      <button className="theme-toggle" onClick={() => zoom(1.25)}>Zoom in</button>
      <button className="theme-toggle" onClick={() => zoom(0.8)}>Zoom out</button>
      <button className="theme-toggle" onClick={fit}>Fit graph</button>
      <button className="theme-toggle" onClick={() => setTransform(defaultTransform)}>Reset view</button>
    </div>
    {message && <p role="status" className="mb-2 text-sm">{message}</p>}
    <div ref={viewport} aria-label="Interactive neighborhood" className="relative h-96 touch-none overflow-clip rounded-xl border border-stone-200 bg-stone-100"
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onLostPointerCapture={event => pointers.current.delete(event.pointerId)}>
      <div className="absolute left-1/2 top-1/2 origin-top-left"
        style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}>
        <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute h-px w-px overflow-visible text-teal-700">
          <defs><marker id={arrow} markerWidth="8" markerHeight="8" refX="8" refY="4" orient="auto">
            <path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" />
          </marker></defs>
          {[...graph.edges.values()].map(({ parent, child }) => {
            const start = points.get(parent)!
            const end = points.get(child)!
            const forward = Math.sign(end.y - start.y)
            const side = Math.sign(end.x - start.x)
            return <line key={`${parent}:${child}`}
              x1={start.x + (forward ? 0 : side * nodeWidth / 2)} y1={start.y + forward * nodeHeight / 2}
              x2={end.x - (forward ? 0 : side * nodeWidth / 2)} y2={end.y - forward * nodeHeight / 2}
              stroke="currentColor" markerEnd={`url(#${arrow})`} />
          })}
        </svg>
        {[...graph.nodes.values()].map(node => {
          const point = points.get(node.id)!
          return <div key={node.id} className="panel absolute flex flex-col items-center justify-center rounded-xl px-2 text-center"
            style={{ left: point.x - nodeWidth / 2, top: point.y - nodeHeight / 2, width: nodeWidth, height: nodeHeight }}
            onFocus={reveal}>
            <button className="max-w-full truncate text-sm font-semibold underline-offset-2 hover:underline"
              aria-current={node.id === sense.name ? 'true' : undefined} aria-label={`${node.label}, ${node.id}`}
              disabled={node.id === sense.name} onClick={() => open(node.id)}>{node.label}</button>
            <code className="max-w-full truncate text-xs text-stone-600">{node.id}</code>
            {node.available && !graph.expanded.has(node.id) && <button className="text-xs text-teal-800 underline"
              disabled={loading.has(node.id)} aria-label={`Expand ${node.label}, ${node.id}`}
              onClick={() => expand(node)}>{loading.has(node.id) ? 'Loading…' : 'Expand'}</button>}
          </div>
        })}
      </div>
    </div>
  </div>
}
