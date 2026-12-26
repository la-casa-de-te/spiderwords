import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { linkedLemma, usingSample } from './dictionary'
import { displayWord, relationships, type Relation, type Sense } from './sense'

type Point = { x: number; y: number }
type Transform = Point & { scale: number }

export type TrailStep = { id: string; label: string; relation: string }

const nodeWidth = 124
const nodeHeight = 58
const pageSize = 8
const defaultTransform = { x: 0, y: 0, scale: 1 }

function groupsFor(sense: Sense) {
  const groups = [
    { title: 'Broader meanings', label: 'Broader', ids: sense.hypernyms },
    { title: 'Narrower meanings', label: 'Narrower', ids: sense.hyponyms },
    ...(Object.entries(relationships) as [Relation, string][]).map(([key, title]) => ({
      title, label: title, ids: sense[key],
    })),
    { title: 'Antonyms', label: 'Antonym', ids: sense.antonyms?.map(([, , id]) => id) ?? [] },
  ]
  return groups.filter(group => group.ids.length)
}

function neighbors(sense: Sense, groups: ReturnType<typeof groupsFor>) {
  const nodes = new Map<string, { id: string; label: string; available: boolean; relations: string[] }>()
  for (const group of groups) {
    for (const id of group.ids) {
      if (id === sense.name) continue
      const existing = nodes.get(id)
      if (existing) {
        if (!existing.relations.includes(group.label)) existing.relations.push(group.label)
        continue
      }
      const lemma = linkedLemma(sense, id)
      // Imported antonyms already carry a label and a verified target synset.
      const opposite = sense.antonyms?.find(([, , target]) => target === id)?.[1]
      nodes.set(id, { id, label: displayWord(opposite || lemma || id), available: Boolean(lemma || opposite), relations: [group.label] })
    }
  }
  return [...nodes.values()]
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

export function InteractiveGraph({ sense, open }: {
  sense: Sense
  open: (id: string, relation: string) => void
}) {
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [transform, setTransform] = useState<Transform>(defaultTransform)
  const viewport = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = viewport.current!
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const pointers = useRef(new Map<number, Point>())
  const arrow = useId()
  const groups = groupsFor(sense)
  const related = neighbors(sense, groups.filter(group => !filter || group.title === filter))
  const term = displayWord(query.trim()).toLowerCase()
  const nodes = related.filter(node => node.label.toLowerCase().includes(term) || node.id.toLowerCase().includes(term))
  const visible = nodes.slice(page * pageSize, (page + 1) * pageSize)
  // Fill opposite sides of the center first and add outer rows as the page fills.
  const points = visible.map((_, index) => ({
    x: (index % 2 ? 1 : -1) * Math.max(66, Math.min(155, width / 2 - nodeWidth / 2 - 12)),
    y: [-71, 71, -139, 139][Math.floor(index / 2)],
  }))

  function zoom(factor: number) {
    setTransform(current => ({ ...current, scale: Math.min(2.5, Math.max(0.025, current.scale * factor)) }))
  }

  function fit() {
    const box = viewport.current!.getBoundingClientRect()
    const graphWidth = 2 * Math.max(0, ...points.map(point => Math.abs(point.x))) + nodeWidth
    const height = 2 * Math.max(0, ...points.map(point => Math.abs(point.y))) + nodeHeight
    setTransform({ x: 0, y: 0, scale: Math.min(1, (box.width - 16) / graphWidth, (box.height - 16) / height) })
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

  function changePage(next: number) {
    setPage(next)
    setTransform(defaultTransform)
  }

  return <div className="mt-4">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
        Relationship
        <select className="theme-toggle max-w-full" value={filter} onChange={event => {
          setFilter(event.target.value)
          setQuery('')
          changePage(0)
        }}>
          <option value="">All relationships</option>
          {groups.map(group => <option key={group.title}>{group.title}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-2" aria-label="Graph controls" role="group">
        <button className="theme-toggle" aria-label="Zoom in" onClick={() => zoom(1.25)}>＋</button>
        <button className="theme-toggle" aria-label="Zoom out" onClick={() => zoom(0.8)}>−</button>
        <button className="theme-toggle" onClick={fit}>Fit graph</button>
      </div>
    </div>
    {related.length > pageSize && <input type="search" aria-label="Find linked senses"
      placeholder="Find linked senses" className="mb-3 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
      value={query} onChange={event => {
        setQuery(event.target.value)
        changePage(0)
      }} />}
    <div ref={viewport} role="group" aria-label="Interactive neighborhood"
      className="word-graph relative h-[22rem] touch-none overflow-clip rounded-xl border border-stone-200"
      onPointerDown={pointerDown} onPointerMove={pointerMove}
      onLostPointerCapture={event => pointers.current.delete(event.pointerId)}>
      <div className="absolute left-1/2 top-1/2 origin-top-left"
        style={{ transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})` }}>
        <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute h-px w-px overflow-visible text-teal-700">
          <defs><marker id={arrow} markerWidth="7" markerHeight="7" refX="7" refY="3.5" orient="auto">
            <path d="M 0 0 L 7 3.5 L 0 7 z" fill="currentColor" />
          </marker></defs>
          {visible.map((node, index) => {
            const point = points[index]
            const direction = Math.sign(point.y)
            const innerX = point.x - Math.sign(point.x) * nodeWidth / 2
            return <path key={node.id} d={`M 0 ${direction * nodeHeight / 2} C 0 ${point.y}, 0 ${point.y}, ${innerX} ${point.y}`}
              fill="none" stroke="currentColor" markerEnd={`url(#${arrow})`} />
          })}
        </svg>
        <div aria-current="true" className="word-node word-node-current" style={{ width: nodeWidth, height: nodeHeight }}>
          <span className="text-xs">Current sense</span>
          <strong className="line-clamp-2">{displayWord(sense.lemma)}</strong>
        </div>
        {visible.map((node, index) => <button key={node.id} className="word-node panel hover:border-teal-700 hover:bg-teal-50"
          style={{ left: points[index].x, top: points[index].y, width: nodeWidth, height: nodeHeight }}
          onFocus={reveal} disabled={!node.available}
          aria-label={`${node.label}, ${node.relations.join(', ')}, ${node.id}`}
          title={`${node.label} · ${node.relations.join(', ')} · ${node.id}`}
          onClick={() => open(node.id, node.relations.join(', '))}>
          <strong className="line-clamp-2 leading-tight">{node.label}</strong>
          <span className="w-full truncate text-[11px] text-teal-800" title={node.relations.join(', ')}>{node.available ? node.relations.join(', ') : usingSample ? 'Outside sample' : 'Unavailable'}</span>
        </button>)}
      </div>
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="text-sm text-stone-600">{nodes.length
        ? `${page * pageSize + 1}–${page * pageSize + visible.length} of ${nodes.length} linked senses`
        : term ? 'No matching linked senses.' : 'No linked senses for this relationship.'}</p>
      {nodes.length > pageSize && <div className="flex gap-2">
        <button className="theme-toggle disabled:opacity-50" disabled={!page} onClick={() => changePage(page - 1)}>Previous</button>
        <button className="theme-toggle disabled:opacity-50" disabled={(page + 1) * pageSize >= nodes.length}
          onClick={() => changePage(page + 1)}>Next</button>
      </div>}
    </div>
  </div>
}
