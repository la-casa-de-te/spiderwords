import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type Point = { x: number; y: number }
type Segment = { start: Point; end: Point }

export function Connectors({ children }: { children: ReactNode }) {
  const graph = useRef<HTMLDivElement>(null)
  const [segments, setSegments] = useState<Segment[]>([])
  useLayoutEffect(() => {
    const element = graph.current!
    const selected = element.querySelector<HTMLElement>('[data-current-node]')!
    const nodes = [...element.querySelectorAll<HTMLElement>('[data-graph-node]')]
    let frame = 0

    function measure() {
      const origin = element.getBoundingClientRect()
      const center = (box: DOMRect): Point => ({
        x: box.left + box.width / 2 - origin.left,
        y: box.top + box.height / 2 - origin.top,
      })
      const start = center(selected.getBoundingClientRect())
      const visible = nodes.filter(node => {
        const fold = node.closest('details')
        return (!fold || fold.open) && node.getClientRects().length > 0
      })
      setSegments(visible.map(node => ({ start, end: center(node.getBoundingClientRect()) })))
    }

    function schedule() {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(measure)
    }

    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    observer.observe(selected)
    nodes.forEach(node => observer.observe(node))
    element.addEventListener('toggle', schedule, true)
    measure()
    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
      element.removeEventListener('toggle', schedule, true)
    }
  }, [])

  return <div className="relative isolate" ref={graph}>
    <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute inset-0 -z-10 size-full">
      {segments.map(({ start, end }, index) =>
        <line key={index} x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke="#cccccc88" />)}
    </svg>
    {children}
  </div>
}
