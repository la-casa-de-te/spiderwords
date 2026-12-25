const scope = new URL(self.registration.scope)
const release = 'oewn-2024'
const dictionary = new URL(`dictionary/${release}/`, scope)
const cachePrefix = 'spiderword-offline-' + scope.pathname + '-'
const cacheName = cachePrefix + release + '-sources-1.4'
const readyKey = new URL('.offline-ready', scope)
let activeDownload

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

async function readyCache(name = cacheName) {
  if (!await caches.has(name)) return undefined
  const cache = await caches.open(name)
  return await cache.match(readyKey) ? cache : undefined
}

async function previousRelease() {
  const names = (await caches.keys()).reverse()
  for (const name of names) {
    if (name === cacheName || !name.startsWith(cachePrefix)) continue
    const cache = await readyCache(name)
    if (cache) return cache
  }
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return
  event.respondWith((async () => {
    const cache = await readyCache().catch(() => undefined)
    const isNavigation = event.request.mode === 'navigate' && url.pathname === scope.pathname
    if (!isNavigation) {
      const saved = await cache?.match(event.request)
      if (saved) return saved
    }
    try {
      return await fetch(event.request)
    } catch (error) {
      const fallback = cache ?? await previousRelease().catch(() => undefined)
      const saved = await fallback?.match(isNavigation ? scope : event.request)
      if (saved) return saved
      throw error
    }
  })())
})

async function download(port, signal) {
  if (await readyCache()) return
  const cache = await caches.open(cacheName)
  async function store(url) {
    const response = await fetch(url, { signal, cache: 'reload' })
    if (!response.ok) throw new Error(`Download failed (${response.status}).`)
    await cache.put(url, response.clone())
    return response
  }
  try {
    const sourceManifest = new URL('sources/manifest.json', dictionary)
    const [shell, metadata, sources] = await Promise.all([
      store(scope).then(response => response.text()),
      store(new URL('manifest.json', dictionary)).then(response => response.json()),
      fetch(sourceManifest, { signal, cache: 'reload' }).then(async response => {
        if (response.status === 404) return undefined
        if (!response.ok) throw new Error(`Source manifest request failed (${response.status}).`)
        await cache.put(sourceManifest, response.clone())
        return response.json()
      }),
    ])
    const assets = [...shell.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map(([, path]) => new URL(path, scope))
      .filter(url => url.origin === scope.origin && url.pathname.startsWith(scope.pathname))
    const files = [...assets, new URL('headwords.json', dictionary),
      ...metadata.senseBuckets.map(bucket => new URL(`senses/${bucket}.json`, dictionary)),
      ...metadata.searchBuckets.map(bucket => new URL(`search/${bucket}.json`, dictionary)),
      ...(sources?.files ?? []).map(file => new URL(`sources/${file}`, dictionary))]
    let next = 0
    let done = 0
    const workers = Array.from({ length: 8 }, async () => {
      while (next < files.length) {
        const url = files[next++]
        await store(url)
        done += 1
        if (done % 10 === 0 || done === files.length) port.postMessage({ done, total: files.length })
      }
    })
    const results = await Promise.allSettled(workers)
    const failure = results.find(result => result.status === 'rejected')
    if (failure) throw failure.reason
    signal.throwIfAborted()
    await cache.put(readyKey, new Response(release))
    for (const key of await caches.keys()) {
      if (key.startsWith(cachePrefix) && key !== cacheName) await caches.delete(key)
    }
  } catch (error) {
    await caches.delete(cacheName)
    throw error
  }
}

self.addEventListener('message', event => {
  const port = event.ports[0]
  if (!port) return
  if (event.data === 'cancel') {
    activeDownload?.abort()
    port.postMessage({})
    return
  }
  event.waitUntil((async () => {
    try {
      if (event.data === 'status') {
        port.postMessage({ ready: Boolean(await readyCache()) })
      } else if (event.data === 'remove') {
        if (activeDownload) throw new Error('Cancel the active download first.')
        await caches.delete(cacheName)
        port.postMessage({ ready: false })
      } else if (event.data === 'download') {
        if (activeDownload) throw new Error('A download is already running.')
        const controller = new AbortController()
        activeDownload = controller
        try {
          await download(port, controller.signal)
          port.postMessage({ ready: true })
        } catch (error) {
          if (controller.signal.aborted) port.postMessage({ ready: false, message: 'Download canceled.' })
          else throw error
        } finally {
          activeDownload = undefined
        }
      }
    } catch {
      port.postMessage({ error: 'Offline storage is unavailable or full, or a download request failed.' })
    }
  })())
})
