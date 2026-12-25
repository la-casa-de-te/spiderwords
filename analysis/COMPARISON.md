# Second opinion compared with the captured app

[Supplied analysis](SOURCE.md) · [Original walkthrough](../README.md) · [Backlog](../TASKS.md)

**Planning takeaway.** A first-time visitor can already type a familiar word and follow a graph. The page gives little guidance about either action. Start by explaining the existing controls and relationships. Keep the larger research tools separate because they need data beyond the recorded responses.

This is a historical comparison. See [Spiderword’s current behavior](../README.md#using-spiderword) for changes since capture. This comparison uses the saved HTML, client script, screenshots and JSON from the original visit. The supplied source has no date or URL to establish whether it saw the same build. Claims about what beginners find difficult are usability hypotheses. No user study was supplied.

## What the evidence supports

| Source observation | Finding and evidence | Task consequence |
|---|---|---|
| Explorer is labeled Synspaces | **Correction.** The [navbar markup](../reference/wordnet.html) marks Wordnet Explorer active at `/gist/wordnet`. Synspaces links to `/gist/synspaces`. Gist is the brand. | WN-01 keeps separate destinations. WN-15 explains the current tool. |
| Root and metadata | **Confirmed.** The [root record](../reference/synsets/entity.n.01.json) has no parents, three children in the stated order, one lemma and no example strings. The [screen](../screens/02-root.png) shows the empty label. | WN-04 preserves it for parity. WN-17 proposes a change. |
| Go jumps to entries and discovery requires IDs | **Correction.** [Enter and Go](../reference/static/gist/js/wordnet.js) submit a lemma search. [Dog](../screens/04-results.png) gives eight choices. Selecting one fetches the ID. Whether the input also accepts an exact ID was not tested. | WN-06 covers existing word lookup. WN-10 and WN-19–20 extend it. |
| Browsing is largely linear | **Correction.** [Dog](../screens/05-dog.png) has two broader senses, 18 narrower senses and inline links to other kinds of relations. A user can branch in several directions. | Preserve multiple parents in WN-05 and WN-21. |
| A breadcrumb would help | **Partly present.** [Abstraction](../screens/03-child.png) shows clickable ancestry. It disappears in results and loading. The [dog record](../reference/synsets/dog.n.01.json) lists canine in the trail even though domestic animal is also a parent. Ancestry cannot reconstruct a visit. | WN-13 adds history and restoration. WN-05 already handles ancestry. |
| Relationship types are unclear | **Partly confirmed.** The graph relies on position. [19 inline groups](../CONTENT.md#inline-fields-in-display-order) already have labels, including meronyms. No antonym field appears in the captured schema. | WN-16 labels existing relationships. WN-25 investigates antonym data. |
| A visual graph is missing | **Partly present.** The [captured graph](../screens/05-dog.png) connects one selected sense to adjacent parents and children with SVG. Choosing a node replaces the focus. | WN-07 covers these lines. WN-21 adds simultaneous branch comparison. |
| Typography and density could improve | **Partly present.** [Captured styles](../reference/static/gist/css/wordnet.css) differentiate the lemma, definition and links. There are no counts or folding controls. [Tree](../reference/synsets/tree.n.01.json) has 180 immediate children. | WN-17–18 address missing summaries and long lists. |
| Raw IDs, little guidance and no version | **Confirmed on this page.** The [initial screen](../screens/02-root.png) lacks instructions or a notation key. The capture does not establish the dataset release. | WN-15 introduces a worked example and records version uncertainty. |

## Decisions for the proposed tools

- **Search.** The [dog response](../reference/search/dog.json) contains seven nouns and one verb, enough to group by part of speech. Frequency is absent. Autocomplete needs prefix suggestions. Full-text search needs a defined set of indexed fields. These are different capabilities.
- **Counts and depth.** Count immediate children from `hyponyms`. Dog's minimum and maximum depths are 8 and 13. These values do not establish how many levels lie below dog. The sample omits some linked records, so it cannot provide reliable subtree totals.
- **Comparison and similarity.** A side-by-side view can use two detail responses. A shortest-path or similarity calculation needs a specified graph, version, allowed relationships and treatment of disconnected senses. A single breadcrumb can omit alternative paths.
- **Export and links.** An ID and the current JSON are available locally. An NLTK example needs compatibility checks. Links to another lexical resource need verified mappings. No matching service or external dataset is assumed.

## Suggested release order

1. **Help visitors read the page.** WN-15–18 explain IDs, label graph rows, hide blank examples and manage large branches. Include keyboard access from WN-12.
2. **Improve finding and revisiting senses.** WN-10, WN-13 and WN-19 address missing matches, navigation history and grouped suggestions. WN-21 and WN-23 can follow independently for comparison and export.
3. **Validate additional data first.** WN-20, WN-22, WN-24 and WN-25 cover indexing, ranking, semantic measures, resource mappings and antonyms. Each can be evaluated separately.
