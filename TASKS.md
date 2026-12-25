# Spiderword backlog

[Implementation order and dependencies](tasks/README.md) · [Current app](README.md#using-spiderword) · [Source comparison](analysis/COMPARISON.md)

[Browser evidence](analysis/VERIFICATION.md) · [Data provenance](analysis/DATA-PROVENANCE.md) · [Lexical studies](analysis/LEXICAL-STUDIES.md)

Each linked task owns its acceptance checklist. A feature can be present while its regression tests are still open. The [original archive](wordnet-reference.zip) preserves the source parity plan and its original wording.

## Core and improvements

| Task | Status or next action |
|---|---|
| [WN-01 · Page shell and navigation](tasks/WN-01.md) | Verified in Chrome with updated desktop, tablet and mobile captures. |
| [WN-02 · Sense and search data access](tasks/WN-02.md) | Chrome verified representative captured searches and sense lookups. |
| [WN-03 · Initial load and view transitions](tasks/WN-03.md) | Asynchronous loading and stale-response guards are implemented. Controlled timing checks remain open. |
| [WN-04 · Sense card and optional fields](tasks/WN-04.md) | Detail cards are implemented. Test all 19 relationship groups. |
| [WN-05 · Breadcrumbs and graph traversal](tasks/WN-05.md) | Ancestry and traversal work. Headless Chrome covers root, dog and comparison of two parents. |
| [WN-06 · Search and result selection](tasks/WN-06.md) | Keyboard autocomplete, submission and result selection are browser-tested. |
| [WN-07 · SVG connectors](tasks/WN-07.md) | SVG edges are verified for root, folded and expanded dog, and expanded tree. |
| [WN-08 · Regression suite and visual review](tasks/WN-08.md) | A reproducible Chrome suite and two captures are available. Additional parity checks remain open. |
| [WN-09 · Recover from failed and overlapping requests](tasks/WN-09.md) | Missing senses and failed loads have recovery views. An injected 503 and retry are verified. Overlap tests remain open. |
| [WN-10 · Empty results and multiword search](tasks/WN-10.md) | Blank guidance and sample underscore retries remain. Encoded punctuation works on the production host. |
| [WN-11 · Responsive graph and viewport](tasks/WN-11.md) | The sample dog graph fits at 390 CSS pixels. Expanded tree connects to its last row. |
| [WN-12 · Keyboard navigation and focus](tasks/WN-12.md) | Heading focus, Escape focus restoration and keyboard autocomplete are covered. Screen-reader review remains open. |
| [WN-13 · Shareable URLs and visit history](tasks/WN-13.md) | Back restores the focused result. Forward and fresh deep links are browser-tested. |
| [WN-14 · Correct instance relationship labels](tasks/WN-14.md) | Plain-language labels are in place. Test both link directions. |
| [WN-15 · Explain the first visit and notation](tasks/WN-15.md) | Help explains the captured notation and active release. Narrow-width help review remains open. |
| [WN-16 · Label graph rows and explain relationships](tasks/WN-16.md) | Hierarchy headings and inline relationship explanations are implemented. |
| [WN-17 · Handle empty examples and summarize neighbors](tasks/WN-17.md) | Immediate neighbor totals include zero. Empty example lists remain hidden. |
| [WN-18 · Make large branches easier to scan](tasks/WN-18.md) | Folded and expanded graphs are verified for dog and tree. |

## Proposed features and research

| Task | Status or next action |
|---|---|
| [WN-19 · Group results and offer word suggestions](tasks/WN-19.md) | Results group by part of speech. Indexed autocomplete supports keyboard selection and independent explicit search. |
| [WN-20 · Evaluate full-text lookup and frequency ordering](tasks/WN-20.md) | A controlled experiment covers match fields, deduplication and synthetic ranks. Production order is preserved. |
| [WN-21 · Compare two branches](tasks/WN-21.md) | Two branch slots and shared children are implemented and browser-tested. Radial prototype remains open. |
| [WN-22 · Evaluate paths and semantic similarity](tasks/WN-22.md) | Path and metric studies agree with Wn 0.13.0 for the tested noun pairs. Broader coverage remains open. |
| [WN-23 · Copy IDs and export a sense](tasks/WN-23.md) | Copy ID fallback and dog JSON export are verified. Additional clipboard and sense-switching checks remain open. |
| [WN-24 · Link to related lexical resources](tasks/WN-24.md) | Spanish, Finnish and Italian OMW sources ship as an optional pack. VerbNet and FrameNet sense joins remain open. |
| [WN-25 · Investigate antonym support](tasks/WN-25.md) | Lexical antonyms are imported with their source and target words. The sample omits the group. |

## New Spiderword follow-ups

| Task | Status or next action |
|---|---|
| [WN-26 · Flag unavailable senses before selection](tasks/WN-26.md) | Unavailable sample links are labeled and the complete dog branch is preserved. |
| [WN-27 · Test theme preferences and contrast](tasks/WN-27.md) | Persistent appearance and representative contrast pairs are verified. Additional state checks remain open. |
| [WN-28 · Verify static hosting and deep links](tasks/WN-28.md) | Production assets, redirect, encoded queries and missing assets are verified on a local static host. |
| [WN-29 · Audit data provenance before redistribution](tasks/WN-29.md) | Provenance and production exclusions are documented. The production build ships attributed OEWN data. |
| [WN-30 · Add local bookmarks for senses](tasks/WN-30.md) | Local bookmarks are implemented. Corrupt and unavailable storage cases need browser coverage. |

## Dictionary and explorer features

| Task | Status or next action |
|---|---|
| [WN-31 · Integrate a complete licensed WordNet release](tasks/WN-31.md) | Open English WordNet 2024 is the default. The pinned importer produced 120,630 senses. |
| [WN-32 · Build a local search index](tasks/WN-32.md) | A release-specific lemma and prefix index is generated with the dictionary. |
| [WN-33 · Add an interactive graph with pan and zoom](tasks/WN-33.md) | Graph pan, pinch, zoom, fit and expansion are implemented. Chrome covers zoom and fit. |
| [WN-34 · Add recent searches](tasks/WN-34.md) | Recent searches support keyboard selection, item removal and clearing in Settings. |
| [WN-35 · Add random word discovery](tasks/WN-35.md) | Random discovery uses the active dictionary. Chrome verifies two distinct successive terms. |
| [WN-36 · Add keyboard shortcuts](tasks/WN-36.md) | Search, root and help shortcuts are configurable in Settings. |
| [WN-37 · Support offline browsing](tasks/WN-37.md) | Offline download, reload, search and traversal work in Chrome. Multi-release upgrade verification remains open. |
| [WN-39 · Optimize startup and bundle size](tasks/WN-39.md) | Dictionary data is sharded and measured separately. Startup measurements and local budgets are documented. |
| [WN-40 · Create a settings and preferences panel](tasks/WN-40.md) | Settings controls appearance, recent searches, shortcuts and offline data. |
