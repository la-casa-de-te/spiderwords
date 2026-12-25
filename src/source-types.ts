export const sourceLanguages = { es: 'Spanish', fi: 'Finnish', it: 'Italian' } as const
export type SourceLanguage = keyof typeof sourceLanguages
export type WordSource = {
  name: string
  id: string
  label: string
  release: string
  license: string
  citation: string
  archive: string
  coverage: number
  unmapped: number
  searchBuckets: string[]
}
export type SourceCatalog = {
  sources: Record<SourceLanguage, WordSource>
  senseBuckets: string[]
  size: number
}
export type WordsBySource = Partial<Record<SourceLanguage, [sourceId: string, words: string[]][]>>
