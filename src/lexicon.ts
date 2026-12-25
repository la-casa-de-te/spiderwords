import inventory from '../reference/inventory.tsv?raw'

import { relationships, type Sense } from './sense'
export { relationships, displayWord } from './sense'
export type { Relation, Sense } from './sense'

export class MissingSenseError extends Error {
  constructor(readonly id: string) {
    super(`Sense unavailable: ${id}`)
    this.name = 'MissingSenseError'
  }
}

const textFields = ['name', 'lemma', 'definition', 'pos'] as const
const depthFields = ['min_depth', 'max_depth'] as const
const arrayFields = ['examples', 'lemmas', 'ancestors', 'hypernyms', 'hyponyms', ...Object.keys(relationships)]

export function validateSense(value: unknown, source: string): asserts value is Sense {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`Malformed sense in ${source}`)
  }
  const fields = value as Record<string, unknown>
  if (!textFields.every(key => typeof fields[key] === 'string') ||
      !depthFields.every(key => Number.isFinite(fields[key])) ||
      !arrayFields.every(key => Array.isArray(fields[key]) && fields[key].every(item => typeof item === 'string'))) {
    throw new TypeError(`Malformed sense fields in ${source}`)
  }
}

const searchFiles = import.meta.glob<unknown>('../reference/search/*.json', { eager: true, import: 'default' })
const senseFiles = import.meta.glob<unknown>('../reference/synsets/*.json', { eager: true, import: 'default' })
const capturedSearches = new Map<string, Sense[]>()
const records = new Map<string, Sense>()

for (const line of inventory.trimEnd().split(/\r?\n/).slice(1)) {
  const [url, path] = line.split('\t')
  if (!path.startsWith('search/') && !path.startsWith('synsets/')) continue
  const params = new URL(url).searchParams
  const key = `../reference/${path}`
  if (path.startsWith('search/')) {
    const list = searchFiles[key]
    const lemma = params.get('lemma')
    if (!Array.isArray(list) || lemma === null) throw new TypeError(`Malformed search fixture: ${path}`)
    for (const sense of list) {
      validateSense(sense, path)
      if (!records.has(sense.name)) records.set(sense.name, sense)
    }
    capturedSearches.set(lemma, list)
    if (!capturedSearches.has(lemma.toLowerCase())) capturedSearches.set(lemma.toLowerCase(), list)
  } else {
    const sense = senseFiles[key]
    validateSense(sense, path)
    if (sense.name !== params.get('synset_key')) throw new TypeError(`Mismatched sense fixture: ${path}`)
    records.set(sense.name, sense)
  }
}

export const rootSense = 'entity.n.01'
export const getSense = (id: string) => records.get(id)

export function getSynset(id: string): Sense {
  const sense = getSense(id)
  if (!sense) throw new MissingSenseError(id)
  return sense
}

export function searchLemma(query: string): Sense[] {
  const trimmed = query.trim()
  if (!trimmed) return []
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ')
  const captured = capturedSearches.get(trimmed) ?? capturedSearches.get(normalized)
  if (captured) return captured
  const term = normalized.replaceAll(' ', '_')
  const exact = records.get(term)
  if (exact) return [exact]
  return lemmaIndex.get(term) ?? []
}


const lemmaIndex = new Map<string, Sense[]>()
for (const sense of records.values()) {
  for (const lemma of new Set(sense.lemmas.map(word => word.toLowerCase()))) {
    const matches = lemmaIndex.get(lemma) ?? []
    matches.push(sense)
    lemmaIndex.set(lemma, matches)
  }
}

export const sampleWords = () => [...lemmaIndex.keys()].sort().map(word => word.replaceAll('_', ' '))
export const sampleHeadwords = () => [...new Set([...records.values()].map(sense => sense.lemma.toLowerCase()))]
