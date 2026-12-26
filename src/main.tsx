import { useEffect, useRef, useState, type FormEvent, type ReactNode, type KeyboardEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, ChevronRight, Menu, Moon, Network, Search, Sun } from 'lucide-react'
import { displayWord, relationships, relationshipHelp, type Relation, type Sense } from './sense'
import { dictionaryManifest, linkedLemma, lookupSense, lookupWord, randomWord, rootSense, sampleLinkLabels, sourceQuery, suggestWords, usingSample } from './dictionary'
import { appearanceValue, booleanValue, legacyAppearance, stringList, usePreference, type Appearance } from './preferences'
import { MultilingualSources, MultilingualWords } from './multilingual'
import { sourceLanguages } from './source-types'
import { OfflineSettings } from './offline'
import { InteractiveGraph, type TrailStep } from './interactive-graph'
import { Connectors } from './neighborhood'
import './styles.css'

type View = { sense: string } | { query: string }

function readView(): View {
  const params = new URLSearchParams(location.search)
  return params.has('q') ? { query: params.get('q') ?? '' } : { sense: params.get('sense') ?? rootSense }
}

type Resolved = { request: View } & ({ results: Sense[] } | { detail: Awaited<ReturnType<typeof lookupSense>> } | { failed: true })

async function resolveView(request: View): Promise<Resolved> {
  try {
    if ('query' in request) return { request, results: await lookupWord(request.query) }
    const sense = await lookupSense(request.sense)
    return { request, detail: sense && await sampleLinkLabels(sense) }
  } catch {
    return { request, failed: true }
  }
}

type OpenSense = (id: string) => void

function readInput() {
  const params = new URLSearchParams(location.search)
  return params.get('q') ?? params.get('qFrom') ?? ''
}

function SenseLink({ id, label, open, graph }: { id: string; label?: string; open: OpenSense; graph?: boolean }) {
  return <button className="sense-link" data-graph-node={graph || undefined} onClick={() => open(id)}>
    <span>{displayWord(label ?? id.split('.')[0])}<small>{id}</small>
      {!label && <small>{usingSample ? 'Outside sample' : 'Unavailable'}</small>}
    </span>
    <ArrowUpRight size={15} aria-hidden="true" />
  </button>
}

type LinkGroup = { title: string; ids: string[]; open: OpenSense; sense: Sense }

function SenseList({ title, ids, open, sense, limit, graph }: LinkGroup & { limit: number; graph?: boolean }) {
  const list = <div className="grid gap-2 sm:grid-cols-2">{ids.map(id =>
    <SenseLink key={id} id={id} label={linkedLemma(sense, id)} open={open} graph={graph} />)}</div>
  if (ids.length <= limit) return list
  return <details className="group">
    <summary className="mb-3 text-sm text-teal-800">
      <span className="group-open:hidden">Show all</span>
      <span className="hidden group-open:inline">Hide</span> {ids.length} senses
      <span className="sr-only"> in {title}</span>
    </summary>
    {list}
  </details>
}

function Branch({ title, ids, open, sense }: LinkGroup) {
  if (!ids.length) return null
  return <section className="branch">
    <h3 className="mb-3 text-sm font-semibold">{title}</h3>
    <SenseList title={title} ids={ids} open={open} sense={sense} limit={12} graph />
  </section>
}

function SenseActions({ sense, saved, toggleSave }: { sense: Sense; saved: boolean; toggleSave: () => void }) {
  const [message, setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(sense.name)
      setMessage('Sense ID copied.')
    } catch {
      setMessage('Select and copy the sense ID manually.')
    }
  }
  function download() {
    const { link_labels, ...record } = sense as Sense & { link_labels?: Record<string, string> }
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2) + '\n'], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = sense.name + '.json'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div>
    <div className="flex flex-wrap gap-2">
      <button className="theme-toggle" onClick={copy}>Copy ID</button>
      <button className="theme-toggle" onClick={download}>Download JSON</button>
      <button className="theme-toggle" onClick={toggleSave} aria-pressed={saved}>{saved ? 'Remove bookmark' : 'Bookmark'}</button>
    </div>
    {message && <p role="status" className="mt-2 text-sm">{message} <code>{sense.name}</code></p>}
  </div>
}

function Detail({ sense, open, saved, toggleSave, compare, graphView, toggleGraph, search, trail, follow, revisit }: {
  sense: Sense; open: OpenSense; saved: boolean; toggleSave: () => void; compare: () => void
  graphView: boolean; toggleGraph: () => void; search: (query: string) => void
  trail: TrailStep[]; follow: (id: string, relation: string) => void; revisit: (index: number) => void
}) {
  const populated = (Object.entries(relationships) as [Relation, string][]).filter(([key]) => sense[key].length)
  return <>
    <nav aria-label="Ancestry" className="mb-5 flex flex-wrap items-center gap-2 text-xs text-stone-600">
      {sense.ancestors.map(id => <span className="flex min-w-0 items-center gap-2 break-all" key={id}>
        <button className="underline-offset-4 hover:underline" onClick={() => open(id)}>{displayWord(linkedLemma(sense, id) ?? id)}{!linkedLemma(sense, id) && <span> · {usingSample ? 'Outside sample' : 'Unavailable'}</span>}</button>
        <ChevronRight size={12} aria-hidden="true" />
      </span>)}
      <span aria-current="page" className="break-all">{displayWord(sense.lemma)}</span>
    </nav>
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <article className="panel overflow-hidden">
        <div className="bg-[#123c38] px-6 py-8 text-white sm:px-9">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
            <span className="rounded-full bg-[#d6ebc5] px-3 py-1 text-[#123c38]">{sense.pos}</span>
            <code className="break-all text-[#d2e3dd]">{sense.name}</code>
          </div>
          <h2 tabIndex={-1} className="mt-5 break-words font-serif text-5xl">{displayWord(sense.lemma)}</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#e1eee9]">{sense.definition}</p>
        </div>
        <aside className="border-b border-stone-200 p-4 sm:p-6" aria-label="Semantic neighborhood">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Network size={19} aria-hidden="true" /><h3 className="font-semibold">Semantic neighborhood</h3></div>
            <button className="theme-toggle" onClick={toggleGraph}>
              {graphView ? 'Show list view' : 'Show interactive graph'}
            </button>
          </div>
          {trail.length > 0 && <nav aria-label="Exploration trail" className="mt-3">
            <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {trail.map((step, index) => <li key={index} className="flex items-center gap-1">
                <button className="text-teal-800 underline underline-offset-2" onClick={() => revisit(index)}>{step.label}</button>
                <span className="sr-only">{step.relation}</span>
                <ChevronRight size={14} aria-hidden="true" />
              </li>)}
              <li aria-current="page" className="font-semibold">{displayWord(sense.lemma)}</li>
            </ol>
          </nav>}
          {graphView ? <InteractiveGraph sense={sense} open={follow} /> : <Connectors>
            <Branch title="Broader meanings (hypernyms)" ids={sense.hypernyms} open={open} sense={sense} />
            <div data-current-node className="mt-5 flex items-center gap-2 rounded-xl bg-[#e6efe8] p-3 text-sm font-semibold">
              <ArrowDown size={16} aria-hidden="true" /><span className="break-all">{sense.name}</span>
            </div>
            <Branch title="Narrower meanings (hyponyms)" ids={sense.hyponyms} open={open} sense={sense} />
          </Connectors>}
          {!graphView && !sense.hypernyms.length && !sense.hyponyms.length && <p className="mt-4 text-sm text-stone-600">This sense has no broader or narrower meanings in the hierarchy.</p>}
        </aside>
        <div className="space-y-6 p-6 sm:p-9">
          <SenseActions sense={sense} saved={saved} toggleSave={toggleSave} />
          <button className="theme-toggle" onClick={compare}>Compare branches</button>
          {sense.lemmas.length > 0 && <section><h3 className="label">Words for this sense</h3>
            <div className="mt-2 flex flex-wrap gap-2">{sense.lemmas.map(word => <span key={word} className="min-w-0 break-words rounded-full bg-[#eef1e7] px-3 py-1 text-sm">{displayWord(word)}</span>)}</div>
          </section>}
          {!usingSample && <MultilingualWords id={sense.name} search={search} />}
          {sense.examples.length > 0 && <section><h3 className="label">Examples</h3>
            <ul className="mt-2 space-y-2">{sense.examples.map((example, index) => <li key={index} className="border-l-2 border-teal-700 pl-3 text-stone-700">“{example}”</li>)}</ul>
          </section>}
          {!!sense.antonyms?.length && <section>
            <h3 className="label">Antonyms</h3>
            <details className="mt-1 text-sm text-stone-600">
              <summary>About antonyms</summary><p className="mt-1">An opposite is linked to the specific word shown in this meaning.</p>
            </details>
            <ul className="mt-2 space-y-2">{sense.antonyms.map(([word, opposite, id]) => <li key={JSON.stringify([word, opposite, id])}>
              <button className="sense-link" onClick={() => open(id)}>
                <span>{word} → {opposite}<small>{id}</small></span><ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </li>)}</ul>
          </section>}
          {populated.map(([key, title]) => <section key={key}><h3 className="label">{title}</h3>
            <details className="mt-1 text-sm text-stone-600">
              <summary>About {title.toLowerCase()}</summary><p className="mt-1">{relationshipHelp[key]}</p>
            </details>
            <div className="mt-2"><SenseList title={title} ids={sense[key]} open={open} sense={sense} limit={8} /></div>
          </section>)}
        </div>
      </article>
    </div>
  </>
}

function Results({ query, results, open, search }: { query: string; results: Sense[]; open: OpenSense; search: (term: string) => void }) {
  const { language } = sourceQuery(query)
  const alternate = query.trim().replace(/\s+/g, '_')
  const groups = new Map<string, Sense[]>()
  for (const sense of results) {
    const group = groups.get(sense.pos) ?? []
    group.push(sense)
    groups.set(sense.pos, group)
  }
  return <section className="panel p-6 sm:p-9">
    <h2 tabIndex={-1} className="font-serif text-3xl">Search results</h2>
    <p className="mt-2 break-words text-sm text-stone-600">{query.trim()
      ? `${results.length} ${results.length === 1 ? 'sense' : 'senses'} for “${query}”`
      : 'Enter a word to see its meanings.'}</p>
    {language && <p className="mt-2 text-sm text-stone-600">Matched against the {sourceLanguages[language]} wordnet.</p>}
    {query.trim() && !results.length && <p className="mt-4 text-sm">{language ? 'No linked English senses for this query.' : 'No match. Try dog, spider, run or bank.'}</p>}
    {usingSample && !results.length && alternate !== query.trim() && <button className="mt-3 break-all font-semibold text-teal-800 underline" onClick={() => search(alternate)}>
      Try {alternate}
    </button>}
    <div className="mt-4 space-y-4">{[...groups].map(([pos, senses]) => <section key={pos}>
      <h3 className="label">{pos}</h3>
      <ul className="divide-y divide-stone-200">
      {senses.map(sense => <li key={sense.name}>
        <button className="group flex w-full items-center gap-4 rounded-lg p-3 text-left hover:bg-[#edf2eb]" data-result-id={sense.name} onClick={() => open(sense.name)}>
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{displayWord(sense.lemma)}</span><code className="ml-2 break-all text-xs text-stone-600">{sense.name}</code>
            <span className="mt-1 block text-sm text-stone-700">{sense.definition}</span>
          </span><ArrowRight className="shrink-0 text-teal-800" size={17} aria-hidden="true" />
        </button>
      </li>)}
      </ul>
    </section>)}</div>
  </section>
}

function App() {
  const [appearance, saveAppearance] = usePreference('appearance', legacyAppearance(), appearanceValue)
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const dark = appearance === 'system' ? systemDark : appearance === 'dark'
  const [menuOpen, setMenuOpen] = useState(false)
  const [bookmarks, saveBookmarks] = usePreference<string[]>('bookmarks', [], stringList)
  const [recent, saveRecent] = usePreference<string[]>('recent', [], stringList)
  const [recordRecent, saveRecordRecent] = usePreference('record-recent', true, booleanValue)
  const [shortcuts, saveShortcuts] = usePreference('shortcuts', true, booleanValue)
  const [storageMessage, setStorageMessage] = useState('')
  const [overlay, setOverlay] = useState<'help' | 'settings' | 'bookmarks' | 'compare'>('help')
  const [graphView, setGraphView] = useState(true)
  const [slots, setSlots] = useState<[Sense | null, Sense | null]>([null, null])
  const [compareMessage, setCompareMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const dialogTrigger = useRef<HTMLElement | null>(null)
  const searchField = useRef<HTMLInputElement>(null)
  const [manifest, setManifest] = useState<Awaited<ReturnType<typeof dictionaryManifest>>>()
  useEffect(() => {
    if (!usingSample) dictionaryManifest().then(setManifest, () => {})
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#151e1e' : '#f8f7f2')
  }, [dark])

  function persisted(saved: boolean) {
    setStorageMessage(saved ? '' : 'Browser storage is unavailable. Changes apply for this visit.')
  }

  function showOverlay(next: typeof overlay) {
    dialogTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    setOverlay(next)
    dialog.current?.showModal()
  }

  const [requestedView, setView] = useState(readView)
  const [resolved, setResolved] = useState<Resolved | null>(null)
  useEffect(() => {
    let current = true
    const frame = window.requestAnimationFrame(async () => {
      const next = await resolveView(requestedView)
      if (current) setResolved(next)
    })
    return () => {
      current = false
      window.cancelAnimationFrame(frame)
    }
  }, [requestedView])
  const view = resolved?.request === requestedView ? resolved : null
  const [input, setInput] = useState(readInput)
  const [showOptions, setShowOptions] = useState(false)
  const [suggestions, setSuggestions] = useState<{ query: string; words: string[] }>()
  const [activeOption, setActiveOption] = useState(-1)
  const recentMode = !input.trim()
  const options = !showOptions ? [] : recentMode ? recent.slice(0, 10)
    : suggestions?.query === input ? suggestions.words : []
  useEffect(() => {
    setActiveOption(-1)
    if (!input.trim() || !showOptions) return
    let current = true
    const delay = window.setTimeout(() => {
      suggestWords(input).then(
        words => { if (current) setSuggestions({ query: input, words }) },
        () => { if (current) setSuggestions({ query: input, words: [] }) },
      )
    }, 120)
    return () => {
      current = false
      window.clearTimeout(delay)
    }
  }, [input, showOptions])
  const previousRandom = useRef('')
  const randomRequest = useRef(0)
  const [randomBusy, setRandomBusy] = useState(false)
  const [randomMessage, setRandomMessage] = useState('')
  const region = useRef<HTMLDivElement>(null)
  const shouldFocus = useRef(false)
  const resultFocus = useRef<string | undefined>(undefined)
  const restoredPosition = useRef<{ x: number; y: number; result?: string } | null>(null)
  useEffect(() => {
    const priorScrollMode = history.scrollRestoration
    history.scrollRestoration = 'manual'
    const capture = () => {
      if (restoredPosition.current || !region.current) return
      const result = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.resultId : undefined
      if (result) resultFocus.current = result
      history.replaceState({ ...history.state, position: { x: window.scrollX, y: window.scrollY, result: resultFocus.current } }, '')
    }
    const restore = (event: PopStateEvent) => {
      restoredPosition.current = event.state?.position ?? { x: 0, y: 0 }
      resultFocus.current = restoredPosition.current?.result
      const next = readView()
      setView(next)
      setInput(readInput())
      setShowOptions(false)
      randomRequest.current += 1
      setRandomBusy(false)
      shouldFocus.current = true
    }
    window.addEventListener('popstate', restore)
    window.addEventListener('scroll', capture, { passive: true })
    document.addEventListener('focusin', capture)
    return () => {
      history.scrollRestoration = priorScrollMode
      window.removeEventListener('popstate', restore)
      window.removeEventListener('scroll', capture)
      document.removeEventListener('focusin', capture)
    }
  }, [])
  useEffect(() => {
    if (view && shouldFocus.current) {
      const position = restoredPosition.current
      const selectedRow = position?.result && region.current?.querySelector<HTMLElement>(
        `[data-result-id="${CSS.escape(position.result)}"]`,
      )
      const target = selectedRow || region.current?.querySelector<HTMLElement>('h2')
      target?.focus({ preventScroll: true })
      if (position) window.scrollTo(position.x, position.y)
      restoredPosition.current = null
      shouldFocus.current = false
    }
  }, [view, requestedView])

  function navigate(next: View, retainedQuery = input, forceHistory = false, trail: TrailStep[] = []) {
    setShowOptions(false)
    randomRequest.current += 1
    setRandomBusy(false)
    setRandomMessage('')
    const url = new URL(location.href)
    url.search = ''
    if ('query' in next) url.searchParams.set('q', next.query)
    else {
      if (next.sense !== rootSense) url.searchParams.set('sense', next.sense)
      if (retainedQuery) url.searchParams.set('qFrom', retainedQuery)
    }
    restoredPosition.current = null
    if (forceHistory || url.href !== location.href) {
      const result = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.resultId : undefined
      history.replaceState({ ...history.state, position: { x: window.scrollX, y: window.scrollY, result: result ?? resultFocus.current } }, '')
      resultFocus.current = undefined
      history.pushState({ trail }, '', url)
    }
    shouldFocus.current = true
    setView(next)
    window.scrollTo(0, 0)
  }

  const open = (sense: string) => navigate({ sense })
  function search(term: string, forceHistory = false) {
    setInput(term)
    if (recordRecent && term.trim()) {
      const normalized = term.trim().toLowerCase().replace(/[\s_]+/g, ' ')
      persisted(saveRecent([term, ...recent.filter(item => item.toLowerCase().replace(/[\s_]+/g, ' ') !== normalized)].slice(0, 10)))
    }
    navigate({ query: term }, term, forceHistory)
  }

  async function discoverWord() {
    const request = ++randomRequest.current
    setRandomBusy(true)
    setRandomMessage('')
    try {
      const word = await randomWord(previousRandom.current)
      if (request !== randomRequest.current) return
      if (!word) {
        setRandomMessage('There are no words to discover in this dictionary.')
        return
      }
      previousRandom.current = word
      search(word, true)
    } catch {
      if (request === randomRequest.current) setRandomMessage('The word list could not load. Try again.')
    } finally {
      if (request === randomRequest.current) setRandomBusy(false)
    }
  }

  function goHome() {
    setInput('')
    navigate({ sense: rootSense }, '')
  }

  function optionKeys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && showOptions) {
      event.preventDefault()
      setShowOptions(false)
    } else if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveOption(index => index === -1 ? (step === 1 ? 0 : options.length - 1)
        : (index + step + options.length) % options.length)
    } else if (event.key === 'Enter' && options[activeOption] !== undefined) {
      event.preventDefault()
      search(options[activeOption])
    }
  }

  useEffect(() => {
    function command(event: globalThis.KeyboardEvent) {
      const target = event.target
      if (!shortcuts || event.defaultPrevented || event.repeat || event.isComposing ||
          event.metaKey || event.ctrlKey || event.altKey || dialog.current?.open ||
          (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select')))) return
      if (event.key === '/') {
        event.preventDefault()
        setMenuOpen(true)
        window.requestAnimationFrame(() => searchField.current?.focus())
      } else if (event.key === 'g') {
        event.preventDefault()
        goHome()
      } else if (event.key === '?') {
        event.preventDefault()
        showOverlay('help')
      }
    }
    window.addEventListener('keydown', command)
    return () => window.removeEventListener('keydown', command)
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    search(input.trim())
  }

  let content: ReactNode
  if (!view) content = <div className="grid min-h-[88vh] place-items-center" role="status">
    <span className="size-[50px] animate-spin rounded-full border-4 border-stone-200 border-t-teal-700 motion-reduce:animate-none" aria-hidden="true" />
    <span className="sr-only">Loading...</span>
  </div>
  else if ('failed' in view) content = <section className="panel p-8">
    <h2 tabIndex={-1} className="font-serif text-3xl">Dictionary could not load</h2>
    <button className="theme-toggle mt-4" onClick={() => {
      shouldFocus.current = true
      setView({ ...requestedView })
    }}>Try again</button>
  </section>
  else if ('results' in view && 'query' in view.request) content = <Results query={view.request.query} results={view.results} open={open} search={term => search(term)} />
  else if ('detail' in view && view.detail) {
    const detail = view.detail
    const trail: TrailStep[] = history.state?.trail ?? []
    content = <Detail key={detail.name} sense={detail} open={open} saved={bookmarks.includes(detail.name)} compare={() => showOverlay('compare')}
      trail={trail}
      follow={(id, relation) => navigate({ sense: id }, input, false,
        [...trail, { id: detail.name, label: displayWord(detail.lemma), relation }].slice(-12))}
      revisit={index => navigate({ sense: trail[index].id }, input, true, trail.slice(0, index))}
      graphView={graphView} toggleGraph={() => setGraphView(current => !current)} search={term => search(term)}
      toggleSave={() => persisted(saveBookmarks(bookmarks.includes(detail.name)
        ? bookmarks.filter(id => id !== detail.name) : [...bookmarks, detail.name]))} />
  } else if ('sense' in view.request) content = <section className="panel p-8">
    <h2 tabIndex={-1} className="font-serif text-3xl">Sense unavailable</h2>
    <p className="mt-3 break-words"><code>{view.request.sense}</code> {usingSample ? 'is outside the local sample.' : 'has no verified match in Open English WordNet 2024.'}</p>
    <button className="mt-5 inline-flex items-center gap-2 font-semibold text-teal-800" onClick={() => open(rootSense)}><ArrowLeft size={16} aria-hidden="true" /> Return to the root</button>
  </section>

  const candidate = view && 'detail' in view ? view.detail : undefined
  const shared = new Set(slots[0]?.hyponyms.filter(id => slots[1]?.hyponyms.includes(id)) ?? [])

  function pin(index: number) {
    if (!candidate) return
    if (slots[1 - index]?.name === candidate.name) {
      setCompareMessage('This sense is already pinned in the other branch.')
      return
    }
    setSlots(branches => index === 0 ? [candidate, branches[1]] : [branches[0], candidate])
    setCompareMessage('')
  }

  return <>
    <header className="border-b border-stone-200 bg-[#fbfaf6]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
        <button className="inline-flex items-center gap-2 text-lg font-bold" onClick={goHome}>
          <span className="rounded-xl bg-[#123c38] p-2 text-white"><Network size={19} aria-hidden="true" /></span> Spiderword
        </button>
        <div className="ml-auto flex items-center gap-2 lg:order-last">
          <button type="button" className="theme-toggle" onClick={() => persisted(saveAppearance(dark ? 'light' : 'dark'))} aria-pressed={dark}>
            {dark ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            Dark mode
          </button>
          <button type="button" className="theme-toggle md:hidden" aria-label="Toggle navigation" aria-controls="site-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
            <Menu size={18} aria-hidden="true" />
          </button>
        </div>
        <div id="site-navigation" className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-3 md:flex md:flex-row lg:w-auto lg:flex-1 md:items-center`}>
          <nav aria-label="Navigation" className="flex shrink-0 flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={() => showOverlay('help')}>Help</button>
            <button type="button" onClick={() => showOverlay('bookmarks')}>Bookmarks</button>
            <button type="button" onClick={() => showOverlay('settings')}>Settings</button>
            {slots.some(Boolean) && <button type="button" onClick={() => showOverlay('compare')}>Compare</button>}
            <button type="button" onClick={discoverWord} disabled={randomBusy}>Random word</button>
          </nav>
          <div className="relative ml-auto w-full min-w-0 max-w-md" onBlur={event => {
            if (!event.currentTarget.contains(event.relatedTarget)) setShowOptions(false)
          }}>
            <form role="search" onSubmit={submit} className="flex items-center gap-2 rounded-2xl border border-stone-300 bg-white p-2">
              <Search size={19} className="ml-2 shrink-0 text-teal-800" aria-hidden="true" />
              <input ref={searchField} type="search" role="combobox" aria-label="Search" aria-autocomplete="list"
                aria-expanded={options.length > 0} aria-controls={options.length ? 'search-options' : undefined}
                aria-activedescendant={options[activeOption] ? `search-option-${activeOption}` : undefined}
                placeholder="Try dog, spider, or run" value={input} autoComplete="off"
                onFocus={() => setShowOptions(true)} onKeyDown={optionKeys}
                onChange={event => { setInput(event.target.value); setShowOptions(true) }}
                className="min-w-0 flex-1 rounded-lg px-2 py-2" />
              <button type="submit" className="rounded-xl bg-[#123c38] px-4 py-2 font-semibold text-white hover:bg-[#215650]">Go</button>
            </form>
            {options.length > 0 && <div className="panel absolute inset-x-0 top-full z-10 mt-2 p-2 shadow-lg">
              {recentMode && <p className="px-2 text-sm font-semibold">Recent searches</p>}
              <ul id="search-options" role="listbox" aria-label={recentMode ? 'Recent searches' : 'Suggested words'}>
                {options.map((word, index) => <li key={word} id={`search-option-${index}`} role="option"
                  aria-selected={activeOption === index} onMouseDown={event => event.preventDefault()}
                  onClick={() => search(word)} className={`cursor-pointer rounded-lg px-2 py-1 hover:bg-stone-100 ${activeOption === index ? 'bg-stone-100' : ''}`}>
                  {word}
                </li>)}
              </ul>
            </div>}
          </div>
        </div>
      </div>
    </header>
    <main className="mx-auto w-[90%] pb-14 pt-9 min-[600px]:w-[600px] sm:pt-14">
      <h1 className="font-serif text-4xl tracking-tight sm:text-6xl">WordNet Explorer</h1>
      <p className="mb-4 mt-3 max-w-xl text-stone-700">Look up a word, choose a meaning, and follow its connections.</p>
      {!usingSample && <MultilingualSources search={term => search(term)} />}
      {randomMessage && <p role="status" className="mb-4 text-sm">{randomMessage}</p>}
      {storageMessage && <p role="status" className="mb-4 text-sm">{storageMessage}</p>}
      <div className="mt-6" ref={region}>{content}</div>
      <footer className="mt-8 text-sm text-stone-600">
        {usingSample ? 'Captured WordNet sample · Release unknown'
          : <><a className="underline" href="https://en-word.net/downloads">Open English WordNet 2024</a> ·
            Derived from Princeton WordNet by the Open English WordNet Community ·
            <a className="underline" href="https://creativecommons.org/licenses/by/4.0/"> CC BY 4.0</a>
            {manifest && <p className="mt-2">
              {Object.entries(manifest.counts).map(([pos, count]) =>
                `${count.toLocaleString()} ${({ n: 'nouns', v: 'verbs', a: 'adjectives', s: 'adjective satellites', r: 'adverbs' } as Record<string, string>)[pos]}`).join(' · ')}
              {' · '}{manifest.unresolved.toLocaleString()} unresolved links
            </p>}
          </>}
      </footer>
    </main>
    <dialog ref={dialog} aria-labelledby="overlay-title" className="panel fixed inset-0 m-auto max-h-[85vh] w-[90%] max-w-lg overflow-auto p-6 backdrop:bg-black/50"
      onClose={() => {
        if (document.activeElement === document.body) dialogTrigger.current?.focus()
      }}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="overlay-title" className="font-serif text-3xl">{overlay === 'help' ? 'Help' : overlay === 'settings' ? 'Settings' : overlay === 'compare' ? 'Compare branches' : 'Bookmarks'}</h2>
        <button className="theme-toggle" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      {overlay === 'help' && <div className="mt-4 space-y-3 text-sm">
        <p>Search for a word like dog, choose a meaning, then follow a related sense.</p>
        <p>In the captured data, <code>dog.n.01</code> means dog, noun, sense 01. An underscore joins words in <code>physical_entity.n.01</code>. The <code>s</code> in <code>red.s.01</code> means adjective satellite, an adjective linked to a central adjective.</p>
        {!usingSample && <p>Search Spanish, Finnish or Italian with a prefix such as <code>es:perro</code>, <code>fi:koira</code> or <code>it:cane</code>.</p>}
        {!usingSample && <p>This explorer uses the published Open English WordNet synset IDs, such as <code>oewn-00001740-n</code>.</p>}
        <p><a className="underline" href="https://camrobjones.com/gist/synspaces">Synspaces</a> is a separate lexical explorer.</p>
        <h3 className="label">Keyboard shortcuts</h3>
        <ul><li><kbd>/</kbd> Focus search</li><li><kbd>g</kbd> Return to the root</li><li><kbd>?</kbd> Open help</li><li><kbd>Esc</kbd> Close help or suggestions</li></ul>
      </div>}
      {overlay === 'bookmarks' && <ul className="mt-4 space-y-2">
        {bookmarks.length === 0 && <li>No saved senses.</li>}
        {[...new Set(bookmarks)].map(id => <li key={id} className="flex flex-wrap items-center justify-between gap-2">
          <button className="underline" onClick={() => { dialog.current?.close(); open(id) }}>{id}</button>
          <button className="theme-toggle" aria-label={`Remove bookmark ${id}`}
            onClick={() => persisted(saveBookmarks(bookmarks.filter(saved => saved !== id)))}>Remove</button>
        </li>)}
      </ul>}
      {overlay === 'compare' && <div className="mt-4">
        {candidate && <p className="mb-3 text-sm">Selected sense <code>{candidate.name}</code></p>}
        <p role="status" className="mb-3 text-sm">{compareMessage || (slots.every(Boolean) && `${shared.size} shared narrower ${shared.size === 1 ? 'sense' : 'senses'}`)}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {slots.map((branch, index) => <section key={index} aria-label={`Branch ${index + 1}`}>
            <h3 className="label">Branch {index + 1}</h3>
            <div className="my-2 flex flex-wrap gap-2">
              {candidate && <button className="theme-toggle" aria-label={`${branch ? 'Replace' : 'Pin'} branch ${index + 1}`}
                onClick={() => pin(index)}>{branch ? 'Replace' : 'Pin selected'}</button>}
              {branch && <button className="theme-toggle" aria-label={`Remove branch ${index + 1}`} onClick={() => {
                setSlots(current => index === 0 ? [null, current[1]] : [current[0], null])
                setCompareMessage('')
              }}>Remove</button>}
            </div>
            {branch && <><p className="font-semibold">{displayWord(branch.lemma)}</p><code className="text-xs">{branch.name}</code>
              <ul className="mt-2 space-y-2">{branch.hyponyms.map(id => <li key={id}>
                <button className="sense-link" onClick={() => { dialog.current?.close(); open(id) }}>
                  <span>{linkedLemma(branch, id) ?? id}<small>{id}</small>{shared.has(id) && <small>Shared child</small>}</span>
                </button>
              </li>)}</ul>
            </>}
          </section>)}
        </div>
      </div>}
      {overlay === 'settings' && <div className="mt-4 space-y-4">
        <label className="flex items-center justify-between gap-2">Appearance
          <select className="theme-toggle" value={appearance} onChange={event => persisted(saveAppearance(event.target.value as Appearance))}>
            <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
          </select>
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={recordRecent}
          onChange={event => persisted(saveRecordRecent(event.target.checked))} /> Record recent searches</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={shortcuts}
          onChange={event => persisted(saveShortcuts(event.target.checked))} /> Enable single-key shortcuts</label>
        {recent.length > 0 && <section>
          <h3 className="label">Recent searches</h3>
          <ul className="my-2 space-y-2">{recent.map(term => <li key={term} className="flex items-center justify-between gap-2">
            {term}<button className="theme-toggle" aria-label={`Remove search ${term}`}
              onClick={() => persisted(saveRecent(recent.filter(item => item !== term)))}>Remove</button>
          </li>)}</ul>
          <button className="theme-toggle" onClick={() => persisted(saveRecent([]))}>Clear recent searches</button>
        </section>}
        <button className="theme-toggle" onClick={() => {
          const saved = [saveAppearance('system'), saveRecordRecent(true), saveShortcuts(true)]
          persisted(saved.every(Boolean))
        }}>Reset preferences</button>
        {!usingSample && <OfflineSettings size={manifest?.size} />}
      </div>}
      {storageMessage && <p role="status" className="mt-4 text-sm">{storageMessage}</p>}
    </dialog>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
