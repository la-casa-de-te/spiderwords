export const relationships = {
  attributes: 'Attributes', causes: 'Causes', entailments: 'Entailments',
  similar_tos: 'Similar meanings', also_sees: 'See also',
  topic_domains: 'Topic domains', in_topic_domains: 'In topic domains',
  usage_domains: 'Usage domains', in_usage_domains: 'In usage domains',
  region_domains: 'Region domains', in_region_domains: 'In region domains',
  member_holonyms: 'Member of', member_meronyms: 'Members',
  part_holonyms: 'Part of', part_meronyms: 'Parts',
  substance_holonyms: 'Substance of', substance_meronyms: 'Substances',
  instance_hypernyms: 'Instance of', instance_hyponyms: 'Instances',
} as const

export type Relation = keyof typeof relationships
export type Sense = Record<Relation, string[]> & {
  name: string
  lemma: string
  definition: string
  pos: string
  examples: string[]
  lemmas: string[]
  ancestors: string[]
  hypernyms: string[]
  hyponyms: string[]
  min_depth: number
  max_depth: number
  antonyms?: [sourceWord: string, targetWord: string, targetSynset: string][]
}

export const displayWord = (word: string) => word.replaceAll('_', ' ')

export const relationshipHelp: Record<Relation, string> = {
  attributes: 'A quality associated with this sense, or a value of that quality.',
  causes: 'An event that this action brings about.',
  entailments: 'An action or event that must occur when this action occurs.',
  similar_tos: 'Senses with a closely related meaning.',
  also_sees: 'Other senses worth consulting.',
  topic_domains: 'Subjects this sense belongs to.',
  in_topic_domains: 'Senses that belong to this subject.',
  usage_domains: 'Usage categories this sense exemplifies.',
  in_usage_domains: 'Senses that exemplify this usage category.',
  region_domains: 'Regions where this sense is used.',
  in_region_domains: 'Senses used in this region.',
  member_holonyms: 'Groups that include this sense as a member.',
  member_meronyms: 'Members that belong to this group.',
  part_holonyms: 'Wholes that contain this sense as a part.',
  part_meronyms: 'Parts that make up this sense.',
  substance_holonyms: 'Things made from this substance.',
  substance_meronyms: 'Substances that make up this thing.',
  instance_hypernyms: 'Classes that this specific instance belongs to.',
  instance_hyponyms: 'Specific instances that belong to this class.',
}
