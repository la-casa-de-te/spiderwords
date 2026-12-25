# Dictionary provenance and release

| Material | Provenance and reuse decision | Production build |
|---|---|---|
| Captured JSON and derived sense catalog | Gist WordNet Explorer responses, recorded in the local inventory. The underlying release and the site's transformations lack verified attribution and reuse terms. Retain as development evidence. | Excluded |
| Inventory metadata | Locally recorded URLs, filenames, lengths and hashes. Retain for integrity tests. | Excluded |
| Original HTML, JavaScript, CSS, fonts and icons | Captured from Gist and the vendor URLs in the inventory. Individual packages may have separate licenses. The capture does not establish permission to redistribute the assembled site assets. | Excluded |
| Original screenshots and reference archive | Captures of the Gist interface and the accompanying reference package. Retain as project evidence pending permission review. | Excluded |
| Open English WordNet 2024 | The Open English WordNet Community derives this release from Princeton WordNet and publishes it under CC BY 4.0. Spiderword supplies source attribution and documents its transformation. | Included as generated data |

The [captured inventory](../reference/inventory.tsv) identifies assets and validation hashes. The [official downloads page](https://en-word.net/downloads) documents the selected release and license. The [release attribution](../public/DICTIONARY-LICENSE.txt) is shipped beside the compiled app and the explorer footer credits the source. The public deployment input is the output of `npm run build`.

## Import and index

The [importer](../scripts/import-wordnet.py) reads pinned WN-LMF XML from the [2024 release](https://github.com/globalwordnet/english-wordnet/releases/tag/2024-edition). It produced 120,630 synsets, 152,286 normalized lemma keys and zero unresolved target occurrences among the projected relationships. The counts are 84,956 nouns, 13,830 verbs, 7,502 adjectives, 10,720 adjective satellites and 3,622 adverbs.

The importer preserves published synset IDs, member and example order, relation direction and all direct parents. Ancestry shows one shortest parent chain, with source parent order breaking ties. Minimum and maximum depths are derived over ordinary and instance parents. The 19 inline categories project the corresponding synset relations, including exemplification for usage. Supported lexical antonyms retain both the source and target word in addition to the target synset identifier. Pronunciation, inflections, verb frames, frequencies, ILI crosswalks and other relation types are outside this projection. The old root and dog links were verified by matching the primary lemma, part of speech and full gloss in both releases.

The index matches Unicode lowercase and treats runs of spaces or underscores as a single separator. Punctuation and accents are significant. Each key keeps an original spelling and the ordered, deduplicated synset IDs from source lexical entries. Two-character prefixes select a shard and scan its keys for up to eight suggestions after 120 ms. Explicit submission is independent of suggestions. Exact IDs and results only load the sense shards they reference.

Generated data is about 93 MB before HTTP compression. The search index accounts for 8.9 MB across 790 shards. The manifest lists the release and available shards. The import command regenerates both the index and records from the pinned archive.

## Multilingual sources

The optional pack imports the [Open Multilingual Wordnet 1.4 archives](https://github.com/omwn/omw-data/releases/tag/v1.4). Each generated pack includes the upstream license file and citation alongside the source archive URL, version, and coverage. The [import script](../scripts/import-sources.py) checks the SHA-256 of each release archive.

| Language | Source | License | Linked English senses |
|---|---|---|---:|
| Spanish | Multilingual Central Repository, OMW 1.4 | CC BY 3.0 | 38,409 |
| Finnish | FinnWordNet, OMW 1.4 | CC BY 3.0 | 116,525 |
| Italian | ItalWordNet, OMW 1.4 | Open Data Commons Attribution | 15,538 |

Spiderword joins synsets only through assigned Collaborative Interlingual Index identifiers. It retains source synset IDs and original word forms. Missing concepts yield no links, and multiple matching senses stay selectable. The join skipped 103 Spanish, 238 Finnish and 25 Italian synsets without both a matching concept and a populated word list. The source panel displays linked words. Search returns the corresponding English sense cards. [Wn interlingual mapping guide](https://wn.readthedocs.io/en/latest/guides/interlingual.html)

The supplemental data and search shards total about 23 MB before HTTP compression. They load when the reader searches a supported language, opens a multilingual disclosure, or downloads the dictionary for offline use. The bundled metadata, unchanged notices and bibliographic citations accompany every imported source. [Open Multilingual Wordnet](https://omwn.org/)
