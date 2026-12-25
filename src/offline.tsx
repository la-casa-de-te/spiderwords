import { sourceCatalog } from './dictionary'
import { useEffect, useState } from 'react'

type Update =
  | { done: number; total: number }
  | { ready: boolean; message?: string }
  | { error: string }
  | Record<never, never>

async function send(action: string, update: (message: Update) => void) {
  try {
    const worker = await navigator.serviceWorker.ready
    const channel = new MessageChannel()
    channel.port1.onmessage = (event: MessageEvent<Update>) => {
      update(event.data)
      if (!('done' in event.data)) channel.port1.close()
    }
    worker.active?.postMessage(action, [channel.port2])
  } catch {
    update({ error: 'Offline storage is unavailable in this browser.' })
  }
}

export function OfflineSettings({ size }: { size?: number }) {
  const [extraSize, setExtraSize] = useState(0)
  const [available, setAvailable] = useState(false)
  const [ready, setReady] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
    let current = true
    sourceCatalog().then(catalog => {
      if (current && catalog) setExtraSize(catalog.size)
    }, () => {})
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'offline-worker.js')
      .then(() => {
        if (!current) return
        setAvailable(true)
        void send('status', update => {
          if (current && 'ready' in update) setReady(update.ready)
        })
      }, () => {})
    return () => { current = false }
  }, [])

  function apply(update: Update) {
    if ('done' in update) {
      setProgress(`${update.done.toLocaleString()} of ${update.total.toLocaleString()} files`)
      return
    }
    setRunning(false)
    setProgress('')
    if ('ready' in update) {
      setReady(update.ready)
      setMessage(update.message ?? '')
    } else if ('error' in update) setMessage(update.error)
  }

  return <section className="space-y-2 border-t border-stone-200 pt-4" aria-labelledby="offline-title">
    <h3 id="offline-title" className="label">Offline dictionary</h3>
    <p className="text-sm">Open English WordNet 2024{size ? ` · Approximately ${Math.ceil((size + extraSize) / 1e6)} MB` : ''}</p>
    {!available && <p className="text-sm">Offline downloads require a secure connection and service worker support.</p>}
    {available && running && <button className="theme-toggle" onClick={() => send('cancel', () => {})}>Cancel download</button>}
    {available && !running && (ready
      ? <button className="theme-toggle" onClick={() => send('remove', apply)}>Remove offline dictionary</button>
      : <button className="theme-toggle" onClick={() => {
        setRunning(true)
        setMessage('')
        setProgress('Starting download…')
        void send('download', apply)
      }}>Download dictionary</button>)}
    <p role="status" className="text-sm">{progress || message || (ready ? 'Ready for offline browsing.' : '')}</p>
  </section>
}
