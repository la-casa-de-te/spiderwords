# Lexical feature studies

## Full-text retrieval and frequency

The [evaluation script](../scripts/evaluate-lexicon.py) compares the query `amber` against a four-sense controlled corpus. It tokenizes definition and example text into case-insensitive Unicode word tokens, treating punctuation and underscores as token boundaries. Each ID is emitted once and retains the matching fields in lemma, definition, example order.

| Mode | Observed order and match reason |
|---|---|
| Lemma | Lemma-only, overlap |
| Lemma and definition | Lemma-only, definition-only, overlap |
| All three fields | Lemma-only, definition-only, example-only, overlap |
| All fields with synthetic frequency | Example-only (7), lemma-only (3), overlap (3), definition-only (missing) |

Ranking places known counts first and keeps source order for ties and missing counts. Synthetic counts exercise that policy. The imported release does not supply a validated frequency field for ranking, and an ID suffix is not a usage count. The UI keeps source order within each part of speech. The four-sense test establishes coverage and explainability. It does not measure ranking quality on real queries.

## Path and similarity evaluation

Run `python3 scripts/evaluate-lexicon.py` after importing the dictionary. To compare against Wn 0.13.0, install that pinned package in an isolated Python environment and pass `--archive` with the same Open English WordNet 2024 file. The script uses a temporary reference database.

The study evaluates pairs of nouns or pairs of verbs from the same release. It walks ordinary and instance parent edges from both endpoints and joins the two paths at a common ancestor. Distance is the number of edges, symmetric in the endpoints. Each path search visits both parents when present. Real roots remain separate. Wu–Palmer uses the deepest common ancestor, then the smallest sum of endpoint distances, then lexical ID as a stable tie-breaker. Unsupported parts of speech, incomplete records and confirmed disconnections each have their own status. The branching fixture has two equally low common ancestors, with a missing-record variant that returns unavailable. The reference formulas use both the shortest path and noun taxonomy depth. [Wn similarity documentation](https://wn.readthedocs.io/en/latest/api/wn.similarity.html)

Both implementations returned noun depth 19 and agreed within 1e-9 for these pairs.

| Pair | Distance | Wu–Palmer | Leacock–Chodorow |
|---|---:|---:|---:|
| Dog and dog | 0 | 1.000000 | 3.637586 |
| Dog and canine, both orders | 1 | 0.962963 | 2.944439 |
| Dog and domestic animal | 1 | 0.941176 | 2.944439 |
| Canine and domestic animal | 7 | 0.666667 | 1.558145 |

The experiment uses direct IDs from the same release as branch comparison. The app does not display similarity scores. Broader metric verification for verbs and tied subsumers remains open.

## External resource mapping

A mapping record needs the source release and synset, the source word when a target is word-level, the target provider and release, the target ID, the match scope, and the evidence for the join. Changes in either dataset release require revalidation.

| Resource | Evaluated join | Result |
|---|---|---|
| VerbNet 3.3 | SemLink 2.0 connects verbs in context and PropBank rolesets to VerbNet classes. | No verified direct OEWN 2024 sense-to-class join. A matching lemma does not resolve class membership. |
| FrameNet 1.7 | SemLink 2.0 maps annotated instances and rolesets to FrameNet frames. | No verified OEWN 2024 sense-to-frame join. One lexical form can occur in multiple frames. |
| Open Multilingual Wordnet and Cygnet | The source synset `oewn-02086723-n` carries CILI `i46360`. The published Cygnet example resolves that concept to French `chien` and other language forms. | Verified concept-level example. The app now ships local links to three OMW 1.4 wordnets. A Cygnet-specific external link remains open. |

The [multilingual source audit](DATA-PROVENANCE.md#multilingual-sources) records the imported datasets and coverage. SemLink documents its versions and joins. Open Multilingual Wordnet packages language-specific WordNets with individual citation records. [SemLink repository](https://github.com/cu-clear/semlink), [OMW data](https://github.com/omwn/omw-data), [Cygnet example](https://github.com/omwn/cygnet/blob/main/notes/api-demo.md)

NLTK snippets require a verified match between the selected ID and an NLTK corpus. The active Open English WordNet uses release-specific synset identifiers, and the captured sample has an unknown release. The sense card exposes the exact ID and JSON without assuming NLTK compatibility. [NLTK WordNet interface](https://www.nltk.org/howto/wordnet.html)
