import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'

const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const profile = await mkdtemp(join(tmpdir(), 'spiderword-check-'))
let failNextPath
const types = new Map([['.html', 'text/html'], ['.js', 'text/javascript'], ['.css', 'text/css'], ['.json', 'application/json']])
const server = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost')
  if (url.pathname === '/gist/wordnet') {
    response.writeHead(308, { Location: '/' + url.search }).end()
    return
  }
  if (url.pathname === failNextPath) {
    failNextPath = undefined
    response.writeHead(503).end('Simulated unavailable dictionary shard')
    return
  }
  const sample = url.pathname.startsWith('/sample/')
  const root = sample ? 'dist-sample' : 'dist'
  const relative = url.pathname.slice(sample ? '/sample/'.length : 1) || 'index.html'
  try {
    const content = await readFile(join(root, relative))
    const type = types.get(extname(relative)) ?? 'text/plain'
    if (request.headers['accept-encoding']?.includes('gzip') && content.length > 512) {
      response.writeHead(200, { 'Content-Type': type, 'Content-Encoding': 'gzip' }).end(gzipSync(content))
    } else response.writeHead(200, { 'Content-Type': type }).end(content)
  } catch {
    response.writeHead(404).end('Missing file')
  }
})
await new Promise((resolve, reject) => {
  server.on('error', reject)
  server.listen(0, '127.0.0.1', resolve)
})
const base = `http://127.0.0.1:${server.address().port}`
const chrome = spawn(chromePath, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-pipe',
  `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
let nextId = 0
let sessionId
let buffer = ''
const pending = new Map()
chrome.stdio[4].setEncoding('utf8').on('data', chunk => {
  buffer += chunk
  const frames = buffer.split('\0')
  buffer = frames.pop()
  for (const frame of frames) {
    const message = JSON.parse(frame)
    if (message.method === 'Runtime.exceptionThrown') {
      console.error(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text)
    }
    if (message.method === 'Network.loadingFailed') console.error(message.params.errorText)
    const callback = pending.get(message.id)
    if (!callback) continue
    pending.delete(message.id)
    callback(message)
  }
})
function cdp(method, params = {}, browser = false) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pending.delete(id)
      reject(new Error('Chrome command timed out: ' + method))
    }, 10_000)
    pending.set(id, message => {
      clearTimeout(timer)
      if (message.error) reject(new Error(message.error.message))
      else resolve(message.result)
    })
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId: browser ? undefined : sessionId }) + '\0')
  })
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
  return result.result.value
}
async function waitFor(expression, timeout = 7_000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const result = await evaluate(expression)
    if (result) return result
    await delay(30)
  }
  console.error(await evaluate(`JSON.stringify({
    focused: document.activeElement?.outerHTML.slice(0, 350),
    input: document.querySelector('input[role=combobox]')?.outerHTML,
    resources: performance.getEntriesByType('resource').map(r => r.name)
  })`))
  throw new Error(`Timed out waiting for ${expression}\n${await evaluate('document.body?.innerText.slice(0, 500)')}`)
}
const pageHeading = text => `document.querySelector('main h2')?.textContent === ${JSON.stringify(text)}`
async function visit(path, heading) {
  await cdp('Page.navigate', { url: base + path })
  await waitFor(pageHeading(heading))
  const perf = await evaluate(`({
    usableMs: Math.round(performance.now()),
    lexicalBytes: performance.getEntriesByType('resource').filter(r => r.name.includes('/dictionary/'))
      .reduce((sum, r) => sum + r.encodedBodySize, 0),
    lexicalRequests: performance.getEntriesByType('resource').filter(r => r.name.includes('/dictionary/')).length
  })`)
  console.log(path, perf)
}
async function screenshot(name, selector) {
  if (!process.env.CAPTURE_EVIDENCE) return
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({ block: 'start' })`)
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' })
  await mkdir('evidence/browser', { recursive: true })
  await writeFile(`evidence/browser/${name}.png`, Buffer.from(data, 'base64'))
}
async function click(text, selector = 'button') {
  const found = await evaluate(`(() => {
    const node = [...document.querySelectorAll(${JSON.stringify(selector)})].find(n => n.textContent.trim() === ${JSON.stringify(text)})
    if (!node) return false
    node.focus()
    node.click()
    return true
  })()`)
  assert.ok(found, text)
}
async function key(name, code, virtual) {
  await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code, windowsVirtualKeyCode: virtual })
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: virtual })
}
try {
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' }, true)
  ;({ sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true }, true))
  await cdp('Page.enable')
  await cdp('Runtime.enable')
  await cdp('Network.enable')
  await cdp('Network.setCacheDisabled', { cacheDisabled: true })
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
  assert.equal((await fetch(base + '/assets/missing.js')).status, 404)
  const shell = await (await fetch(base)).text()
  const assetPaths = [...shell.matchAll(/(?:src|href)="([^"]+)"/g)].map(([, path]) => path)
  for (const path of assetPaths) {
    const response = await fetch(new URL(path, base))
    assert.equal(response.headers.get('content-type'), types.get(extname(path)))
  }
  await visit('/', 'entity')
  const graph = '[aria-label="Interactive neighborhood"]'
  await waitFor(`document.querySelectorAll(${JSON.stringify(graph + ' button')}).length === 3`)
  await evaluate("document.querySelector('[aria-label=\"Zoom in\"]').click()")
  await waitFor(`document.querySelector(${JSON.stringify(graph + ' > div')}).style.transform.includes('1.25')`)
  await click('Fit graph')
  await screenshot('root-graph', 'aside')
  await evaluate(`document.querySelector(${JSON.stringify(graph + ' button')}).focus()`)
  const neighbor = await evaluate('document.activeElement.querySelector("strong").textContent')
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', text: '\r', windowsVirtualKeyCode: 13 })
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await waitFor(pageHeading(neighbor))
  await waitFor("document.querySelector('[aria-label=\"Exploration trail\"] button')?.textContent === 'entity'")
  await click('entity', '[aria-label="Exploration trail"] button')
  await waitFor(pageHeading('entity'))
  await evaluate('history.back()')
  await waitFor(pageHeading(neighbor))
  await waitFor("document.querySelector('[aria-label=\"Exploration trail\"] button')?.textContent === 'entity'")
  await click('Show list view')
  await waitFor("Boolean(document.querySelector('aside [data-current-node]'))")
  failNextPath = '/dictionary/oewn-2024/senses/0208.json'
  await visit('/gist/wordnet?sense=dog.n.01', 'Dictionary could not load')
  await click('Try again')
  await waitFor(pageHeading('dog'))
  await visit('/gist/wordnet?sense=dog.n.01', 'dog')
  if (process.env.CHECK_SOURCES) {
    assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry => entry.name.includes('/sources/'))"), false)
    await evaluate("document.querySelector('article details').open = true")
    await waitFor("document.querySelector('article [lang=es]')?.innerText.includes('perro')")
    await waitFor("document.querySelector('article [lang=fi]')?.innerText.includes('koira')")
    await waitFor("document.querySelector('article [lang=it]')?.innerText.includes('cane')")
    await click('perro', 'article [lang=es] button')
    await waitFor("Boolean(document.querySelector('[data-result-id=oewn-02086723-n]'))")
    for (const query of ['es:perro', 'fi:koira', 'it:cane']) {
      await visit('/?q=' + encodeURIComponent(query), 'Search results')
      await waitFor("Boolean(document.querySelector('[data-result-id=oewn-02086723-n]'))")
    }
    await evaluate(`(() => {
      const input = document.querySelector('input[role=combobox]')
      input.focus()
      input.select()
    })()`)
    await cdp('Input.insertText', { text: 'it:cane' })
    await waitFor("document.querySelector('[role=listbox]')?.textContent.includes('it:cane')")
  }
  await visit('/?q=dog', 'Search results')
  assert.equal(await evaluate("document.querySelectorAll('[data-result-id]').length"), 8)
  await evaluate(`(() => {
    const row = document.querySelector('[data-result-id="oewn-02086723-n"]')
    row.focus()
    row.click()
  })()`)
  await waitFor(pageHeading('dog'))
  await evaluate('history.back()')
  await waitFor("document.activeElement.dataset.resultId === 'oewn-02086723-n'")
  await evaluate('history.forward()')
  await waitFor(pageHeading('dog'))
  await click('Bookmark')
  await click('Bookmarks')
  await waitFor("document.querySelector('dialog[open]').innerText.includes('oewn-02086723-n')")
  await key('Escape', 'Escape', 27)
  await waitFor("document.activeElement.textContent.trim() === 'Bookmarks'")
  await evaluate(`(() => {
    const input = document.querySelector('input[role=combobox]')
    input.focus()
    input.select()
  })()`)
  await cdp('Input.insertText', { text: 'spid' })
  await waitFor("document.querySelector('input[role=combobox]').value === 'spid'")
  await waitFor("document.querySelector('[role=listbox]')?.textContent.includes('spider')")
  await key('ArrowDown', 'ArrowDown', 40)
  await key('Enter', 'Enter', 13)
  await waitFor(pageHeading('Search results'))
  const priorQuery = await evaluate("new URL(location.href).searchParams.get('q')")
  await click('Random word')
  const firstRandom = await waitFor(`(() => { const q = new URL(location.href).searchParams.get('q'); return q !== ${JSON.stringify(priorQuery)} && q })()`)
  await waitFor(pageHeading('Search results'))
  await click('Random word')
  await waitFor(`new URL(location.href).searchParams.get('q') !== ${JSON.stringify(firstRandom)}`)

  await click('Settings')
  await evaluate(`(() => {
    const select = document.querySelector('dialog select')
    select.value = 'dark'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await waitFor("document.documentElement.dataset.theme === 'dark'")
  await click('Close', 'dialog button')
  await visit('/?q=a%26b%3F%23', 'Search results')
  await waitFor("document.documentElement.dataset.theme === 'dark'")
  await click('Dark mode')
  await waitFor("document.documentElement.dataset.theme === 'light'")
  await visit('/?sense=unknown.n.01', 'Sense unavailable')
  await visit('/sample/?sense=dog.n.01', 'dog')
  await click('Show list view')
  await waitFor("document.querySelectorAll('aside svg line').length === 2")
  await evaluate(`(() => {
    navigator.clipboard.writeText = async () => { throw new Error('Clipboard denied') }
    URL.createObjectURL = blob => {
      window.testExport = blob.text()
      return 'blob:spiderword-test'
    }
    HTMLAnchorElement.prototype.click = function () { window.testFilename = this.download }
  })()`)
  await click('Copy ID')
  await waitFor("document.querySelector('main [role=status]')?.textContent.includes('dog.n.01')")
  await click('Download JSON')
  assert.equal(await evaluate('window.testFilename'), 'dog.n.01.json')
  assert.deepEqual(JSON.parse(await evaluate('window.testExport')),
    JSON.parse(await readFile('reference/synsets/dog.n.01.json', 'utf8')))
  await evaluate("document.querySelector('aside details').open = true")
  await waitFor("document.querySelectorAll('aside svg line').length === 20")
  await waitFor("document.querySelector('aside').innerText.includes('Outside sample')")
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await waitFor("document.documentElement.scrollWidth === 390")
  await screenshot('sample-dog-mobile', 'aside')
  await visit('/sample/?sense=canine.n.02', 'canine')
  await click('Compare branches')
  await evaluate("document.querySelector('[aria-label=\"Pin branch 1\"]').click()")
  await click('Close', 'dialog button')
  await evaluate(`(() => {
    const url = new URL(location.href)
    url.searchParams.set('sense', 'domestic_animal.n.01')
    history.pushState(null, '', url)
    dispatchEvent(new PopStateEvent('popstate'))
  })()`)
  await waitFor(pageHeading('domestic animal'))
  await click('Compare branches')
  await evaluate("document.querySelector('[aria-label=\"Pin branch 2\"]').click()")
  await waitFor("document.querySelector('dialog').innerText.includes('1 shared narrower sense')")
  await key('Escape', 'Escape', 27)
  await visit('/sample/?sense=tree.n.01', 'tree')
  await evaluate(`(() => {
    const select = document.querySelector('aside select')
    select.value = 'Narrower meanings'
    select.dispatchEvent(new Event('change', { bubbles: true }))
  })()`)
  await waitFor("document.querySelector('aside [role=status]').textContent.startsWith('1–8 of')")
  await click('Next', 'aside button')
  await waitFor("document.querySelector('aside [role=status]').textContent.startsWith('9–16 of')")
  await waitFor("document.documentElement.scrollWidth === 390")
  await click('Show list view')
  await evaluate("document.querySelector('aside details').open = true")
  await waitFor("document.querySelectorAll('aside svg line').length === 181")
  await visit('/sample/', 'entity')
  await click('Show list view')
  await waitFor("document.querySelectorAll('aside svg line').length === 3")
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })

  if (process.env.CHECK_OFFLINE) {
    await visit('/', 'entity')
    await click('Settings')
    await waitFor("document.querySelector('dialog').innerText.includes('Download dictionary')")
    await click('Download dictionary', 'dialog button')
    await waitFor("document.querySelector('dialog').innerText.includes('Ready for offline browsing.')", 55_000)
    await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
    await visit(process.env.CHECK_SOURCES ? '/?q=fi%3Akoira' : '/?q=dog', 'Search results')
    await evaluate("document.querySelector('[data-result-id]').click()")
    await waitFor(pageHeading('dog'))
    if (process.env.CHECK_SOURCES) {
      await evaluate("document.querySelector('article details').open = true")
      await waitFor("document.querySelector('article [lang=it]')?.innerText.includes('cane')")
    }
  }
  console.log('Browser checks passed.')
} finally {
  server.closeAllConnections()
  server.close()
  const exited = new Promise(resolve => chrome.once('exit', resolve))
  chrome.kill()
  await Promise.race([exited, delay(2000)])
  await rm(profile, { recursive: true, force: true })
}
