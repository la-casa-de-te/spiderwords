import { sourceLanguages, type SourceCatalog, type SourceLanguage, type WordsBySource } from './source-types'
import { relationships, type Sense } from './sense'

declare const __SAMPLE_DICTIONARY__: boolean

type DictionarySense = Sense & { link_labels?: Record<string, string> }
type Manifest = {
  release: string
  counts: Record<string, number>
  unresolved: number
  size: number
  senseBuckets: string[]
  searchBuckets: string[]
}
type SparseField = keyof typeof relationships | 'hypernyms' | 'hyponyms'
type StoredSense = Omit<DictionarySense, SparseField> & Partial<Pick<DictionarySense, SparseField>>
const emptyRelations = Object.fromEntries(
  [...Object.keys(relationships), 'hypernyms', 'hyponyms'].map(field => [field, [] as string[]]),
) as Pick<Sense, SparseField>

type Index = Record<string, [spelling: string, ids: string[]]>

export const usingSample = __SAMPLE_DICTIONARY__
export const rootSense = usingSample ? 'entity.n.01' : 'oewn-00001740-n'
const legacyIds = new Map([
  ['entity.n.01', 'oewn-00001740-n'],
  ['dog.n.01', 'oewn-02086723-n'],
])
const base = new URL(/* @vite-ignore */ '../dictionary/oewn-2024/', import.meta.url).href
const pending = new Map<string, Promise<unknown>>()

class DictionaryRequestError extends Error {
  constructor(readonly status: number) {
    super(`Dictionary request failed (${status})`)
  }
}

function load<T>(path: string): Promise<T> {
  let request = pending.get(path)
  if (!request) {
    request = fetch(base + path)
      .then(response => {
        if (!response.ok) throw new DictionaryRequestError(response.status)
        return response.json()
      })
      .catch(error => {
        pending.delete(path)
        throw error
      })
    pending.set(path, request)
  }
  return request as Promise<T>
}

export const dictionaryManifest = () => load<Manifest>('manifest.json')
const sample = () => import('./lexicon')
const normalize = (text: string) => text.toLowerCase().split(/[\s_]+/u).filter(Boolean).join(' ')
const indexBucket = (text: string) => Array.from(text).slice(0, 2)
  .map(char => char.codePointAt(0)!.toString(16)).join('-')

export async function sourceCatalog() {
  if (usingSample) return undefined
  try {
    return await load<SourceCatalog>('sources/manifest.json')
  } catch (error) {
    if (error instanceof DictionaryRequestError && error.status === 404) return undefined
    throw error
  }
}

export async function sourceWords(id: string): Promise<WordsBySource> {
  const catalog = await sourceCatalog()
  const bucket = id.slice(5, 8)
  if (!catalog?.senseBuckets.includes(bucket)) return {}
  return (await load<Record<string, WordsBySource>>(`sources/senses/${bucket}.json`))[id] ?? {}
}

export function sourceQuery(query: string) {
  const match = /^([a-z]{2}):\s*(.*)$/is.exec(query.trimStart())
  if (!usingSample && match && Object.hasOwn(sourceLanguages, match[1].toLowerCase())) {
    return { language: match[1].toLowerCase() as SourceLanguage, word: normalize(match[2]) }
  }
  return { language: undefined, word: normalize(query) }
}

async function termsFor(word: string, language?: SourceLanguage) {
  const bucket = indexBucket(word)
  if (language) {
    const source = (await sourceCatalog())?.sources[language]
    return source?.searchBuckets.includes(bucket) ? load<Index>(`sources/search/${language}/${bucket}.json`) : undefined
  }
  const manifest = await dictionaryManifest()
  return manifest.searchBuckets.includes(bucket) ? load<Index>(`search/${bucket}.json`) : undefined
}

export async function lookupSense(requestedId: string): Promise<DictionarySense | undefined> {
  if (usingSample) return (await sample()).getSense(requestedId)
  const id = legacyIds.get(requestedId) ?? requestedId
  const match = /^oewn-(\d{4})\d{4}-[nvasr]$/.exec(id)
  if (!match) return undefined
  const bucket = match[1]
  const manifest = await dictionaryManifest()
  if (!manifest.senseBuckets.includes(bucket)) return undefined
  const record = (await load<Record<string, StoredSense>>(`senses/${bucket}.json`))[id]
  return record && { ...emptyRelations, ...record }
}

export async function lookupWord(query: string): Promise<DictionarySense[]> {
  if (usingSample) return (await sample()).searchLemma(query)
  const { word, language } = sourceQuery(query)
  if (!word) return []
  if (!language && (legacyIds.has(word) || /^oewn-\d{8}-[nvasr]$/.test(word))) {
    const sense = await lookupSense(word)
    return sense ? [sense] : []
  }
  const terms = await termsFor(word, language)
  const ids = terms && Object.hasOwn(terms, word) ? terms[word][1] : []
  const records = await Promise.all(ids.map(lookupSense))
  return records.filter(sense => sense !== undefined)
}

export async function suggestWords(query: string, limit = 8) {
  const { word: term, language } = sourceQuery(query)
  if (Array.from(term).length < 2) return []
  if (usingSample) return (await sample()).sampleWords().filter(word => normalize(word).startsWith(term)).slice(0, limit)
  const terms = await termsFor(term, language)
  if (!terms) return []
  const matches = []
  for (const [key, [spelling]] of Object.entries(terms)) {
    if (key.startsWith(term)) matches.push(language ? `${language}:${spelling}` : spelling)
    if (matches.length === limit) break
  }
  return matches
}

export async function randomWord(previous: string) {
  const words = usingSample ? (await sample()).sampleHeadwords() : await load<string[]>('headwords.json')
  const excludedIndex = words.length > 1 ? words.indexOf(previous) : -1
  const eligible = words.length - Number(excludedIndex !== -1)
  if (!eligible) return undefined
  const index = Math.floor(Math.random() * eligible)
  return words[excludedIndex !== -1 && index >= excludedIndex ? index + 1 : index]
}

export function linkedLemma(sense: DictionarySense, id: string) {
  return sense.link_labels?.[id]
}

export async function sampleLinkLabels(sense: DictionarySense) {
  if (!usingSample) return sense
  const { getSense } = await sample()
  const ids = Object.values(sense).flat().filter((value): value is string => typeof value === 'string')
  const labels: Record<string, string> = {}
  for (const id of ids) {
    const linked = getSense(id)
    if (linked) labels[id] = linked.lemma
  }
  return { ...sense, link_labels: labels }
}
