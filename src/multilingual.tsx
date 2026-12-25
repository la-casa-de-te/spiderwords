import { useEffect, useState } from 'react'
import { sourceCatalog, sourceWords } from './dictionary'
import { sourceLanguages, type SourceCatalog, type SourceLanguage, type WordsBySource } from './source-types'

type Details = { catalog?: SourceCatalog; words: WordsBySource } | 'error'

export function MultilingualWords({ id, search }: { id: string; search: (query: string) => void }) {
  const [show, setShow] = useState(false)
  const [details, setDetails] = useState<Details>()
  const [request, setRequest] = useState(0)

  useEffect(() => {
    if (!show || details !== undefined) return
    let current = true
    Promise.all([sourceCatalog(), sourceWords(id)]).then(
      ([catalog, words]) => { if (current) setDetails({ catalog, words }) },
      () => { if (current) setDetails('error') },
    )
    return () => { current = false }
  }, [id, show, request, details])

  return <details onToggle={event => setShow(event.currentTarget.open)}>
    <summary className="label">Words in other languages</summary>
    <div className="mt-2 space-y-3 text-sm">
      {details === undefined && <p role="status">Loading multilingual sources…</p>}
      {details === 'error' && <div>
        <p role="status">Multilingual sources could not load.</p>
        <button className="mt-2 font-semibold text-teal-800 underline" onClick={() => {
          setDetails(undefined)
          setRequest(current => current + 1)
        }}>Try again</button>
      </div>}
      {details && details !== 'error' && <>
        {!details.catalog && <p>Multilingual sources are unavailable in this build.</p>}
        {details.catalog && Object.keys(details.words).length === 0 && <p>No linked words for this sense.</p>}
        {(Object.keys(details.words) as SourceLanguage[]).map(language => {
          const source = details.catalog?.sources[language]
          if (!source) return null
          return <section key={language}>
            <h4 className="font-semibold">{sourceLanguages[language]}</h4>
            <ul className="mt-1 space-y-1">
              {details.words[language]?.map(([sourceId, words]) => <li key={sourceId}>
                <div lang={language} className="flex flex-wrap gap-x-3 gap-y-1">
                  {words.map(word => <button className="text-teal-800 underline" key={word}
                    onClick={() => search(`${language}:${word}`)}>{word}</button>)}
                </div>
                <small className="text-stone-600">{source.label} · <code>{sourceId}</code></small>
              </li>)}
            </ul>
          </section>
        })}
      </>}
    </div>
  </details>
}

export function MultilingualSources({ search }: { search: (query: string) => void }) {
  const [catalog, setCatalog] = useState<SourceCatalog | null>()
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!show || catalog) return
    let current = true
    sourceCatalog().then(
      result => { if (current) setCatalog(result ?? null) },
      () => { if (current) setCatalog(null) },
    )
    return () => { current = false }
  }, [catalog, show])
  const examples: Record<SourceLanguage, string> = { es: 'perro', fi: 'koira', it: 'cane' }
  return <details className="text-sm text-stone-700" onToggle={event => setShow(event.currentTarget.open)}>
    <summary className="font-semibold">Multilingual sources</summary>
    {catalog === undefined && <p role="status" className="mt-2">Loading source information…</p>}
    {catalog === null && <p className="mt-2">Multilingual sources are currently unavailable.</p>}
    {catalog && <>
      <p className="mt-2">Search by a language prefix, or open a sense to see its linked words.</p>
      <ul className="mt-2 space-y-3">{(Object.entries(catalog.sources) as [SourceLanguage, SourceCatalog['sources'][SourceLanguage]][])
        .map(([language, source]) => <li key={language}>
          <strong>{source.label} · OMW {source.release}</strong>
          <p>{source.coverage.toLocaleString()} linked English senses</p>
          <p className="flex flex-wrap gap-x-3">
            <button className="underline" onClick={() => search(`${language}:${examples[language]}`)}>Try {language}:{examples[language]}</button>
            <a className="underline" href={source.archive}>Source archive</a>
            <a className="underline" href={source.license}>License</a>
          </p>
        </li>)}</ul>
    </>}
  </details>
}
