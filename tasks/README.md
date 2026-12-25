# Spiderword implementation order

[Project overview](../README.md) · [Status by ID](../TASKS.md) · [Source comparison](../analysis/COMPARISON.md) · [Fixture index](../CONTENT.md)

Use the [backlog](../TASKS.md) for current status. Step numbers give a suggested sequence. WN numbers are stable IDs. Each task lists its direct dependencies and acceptance checks. Unchecked items may already have code and still need verification.

The original screenshots and fixtures describe the captured site. Compare them with [Spiderword’s documented differences](../README.md#using-spiderword). Save new screenshots in evidence/ and leave the original capture intact.

**Recommended feature sequence** — Start with [data provenance](WN-29.md), then integrate the [full dictionary](WN-31.md) and [local search index](WN-32.md). Use the index for [autocomplete](WN-19.md). [Unavailable-link labels](WN-26.md) and [random discovery](WN-35.md) can ship with the current sample.

See the backlog for implementation status and remaining verification. The feature list retains its original IDs and skips WN-38, the CI proposal.

## Core explorer and reference checks

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 01 | [WN-01 · Page shell and navigation](WN-01.md) | P0 | None |
| 02 | [WN-02 · Sense and search data access](WN-02.md) | P0 | None |
| 03 | [WN-03 · Initial load and view transitions](WN-03.md) | P0 | [WN-01](WN-01.md), [WN-02](WN-02.md) |
| 04 | [WN-04 · Sense card and optional fields](WN-04.md) | P0 | [WN-03](WN-03.md) |
| 05 | [WN-05 · Breadcrumbs and graph traversal](WN-05.md) | P0 | [WN-04](WN-04.md) |
| 06 | [WN-06 · Search and result selection](WN-06.md) | P0 | [WN-03](WN-03.md), [WN-04](WN-04.md) |
| 07 | [WN-07 · SVG connectors](WN-07.md) | P1 | [WN-05](WN-05.md) |
| 08 | [WN-08 · Regression suite and visual review](WN-08.md) | P1 | [WN-01](WN-01.md), [WN-02](WN-02.md), [WN-03](WN-03.md), [WN-04](WN-04.md), [WN-05](WN-05.md), [WN-06](WN-06.md), [WN-07](WN-07.md) |

## Improve reliability and access

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 09 | [WN-09 · Recover from failed and overlapping requests](WN-09.md) | P1 | [WN-02](WN-02.md), [WN-03](WN-03.md), [WN-06](WN-06.md) |
| 10 | [WN-11 · Responsive graph and viewport](WN-11.md) | P1 | [WN-01](WN-01.md), [WN-07](WN-07.md) |
| 11 | [WN-12 · Keyboard navigation and focus](WN-12.md) | P1 | [WN-01](WN-01.md), [WN-04](WN-04.md), [WN-05](WN-05.md), [WN-06](WN-06.md) |
| 12 | [WN-10 · Empty results and multiword search](WN-10.md) | P1 | [WN-06](WN-06.md), [WN-09](WN-09.md) |
| 13 | [WN-13 · Shareable URLs and visit history](WN-13.md) | P1 | [WN-05](WN-05.md), [WN-06](WN-06.md), [WN-09](WN-09.md), [WN-12](WN-12.md) |

## Explain the hierarchy

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 14 | [WN-14 · Correct instance relationship labels](WN-14.md) | P1 | [WN-04](WN-04.md) |
| 15 | [WN-15 · Explain the first visit and notation](WN-15.md) | P1 | [WN-01](WN-01.md), [WN-04](WN-04.md) |
| 16 | [WN-16 · Label graph rows and explain relationships](WN-16.md) | P1 | [WN-05](WN-05.md), [WN-12](WN-12.md) |
| 17 | [WN-17 · Handle empty examples and summarize neighbors](WN-17.md) | P1 | [WN-04](WN-04.md), [WN-05](WN-05.md) |
| 18 | [WN-18 · Make large branches easier to scan](WN-18.md) | P1 | [WN-07](WN-07.md), [WN-12](WN-12.md), [WN-17](WN-17.md) |

## Extend the interface

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 19 | [WN-19 · Group results and offer word suggestions](WN-19.md) | P2 | [WN-06](WN-06.md), [WN-09](WN-09.md), [WN-12](WN-12.md) |
| 20 | [WN-21 · Compare two branches](WN-21.md) | P2 | [WN-05](WN-05.md), [WN-07](WN-07.md), [WN-12](WN-12.md) |
| 21 | [WN-23 · Copy IDs and export a sense](WN-23.md) | P2 | [WN-04](WN-04.md), [WN-12](WN-12.md) |

## Evaluate additional data and research tools

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 22 | [WN-20 · Evaluate full-text lookup and frequency ordering](WN-20.md) | P3 | [WN-02](WN-02.md), [WN-19](WN-19.md) |
| 23 | [WN-22 · Evaluate paths and semantic similarity](WN-22.md) | P3 | [WN-02](WN-02.md), [WN-21](WN-21.md) |
| 24 | [WN-24 · Link to related lexical resources](WN-24.md) | P3 | [WN-02](WN-02.md) |
| 25 | [WN-25 · Investigate antonym support](WN-25.md) | P3 | [WN-02](WN-02.md), [WN-16](WN-16.md) |

## Spiderword follow-ups

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 26 | [WN-26 · Flag unavailable senses before selection](WN-26.md) | P1 | [WN-02](WN-02.md) |
| 27 | [WN-27 · Test theme preferences and contrast](WN-27.md) | P1 | [WN-01](WN-01.md) |
| 28 | [WN-28 · Verify static hosting and deep links](WN-28.md) | P1 | [WN-01](WN-01.md) |
| 29 | [WN-29 · Audit data provenance before redistribution](WN-29.md) | P1 | [WN-02](WN-02.md) |
| 30 | [WN-30 · Add local bookmarks for senses](WN-30.md) | P2 | [WN-02](WN-02.md) |

## Dictionary and explorer features

| Step | Task | Priority | Direct dependencies |
|---:|---|---|---|
| 31 | [WN-31 · Integrate a complete licensed WordNet release](WN-31.md) | P1 | [WN-02](WN-02.md), [WN-29](WN-29.md) |
| 32 | [WN-32 · Build a local search index](WN-32.md) | P1 | [WN-31](WN-31.md) |
| 33 | [WN-33 · Add an interactive graph with pan and zoom](WN-33.md) | P2 | [WN-07](WN-07.md), [WN-11](WN-11.md), [WN-12](WN-12.md) |
| 34 | [WN-34 · Add recent searches](WN-34.md) | P2 | [WN-06](WN-06.md) |
| 35 | [WN-35 · Add random word discovery](WN-35.md) | P2 | [WN-02](WN-02.md) |
| 36 | [WN-36 · Add keyboard shortcuts](WN-36.md) | P2 | [WN-12](WN-12.md) |
| 37 | [WN-37 · Support offline browsing](WN-37.md) | P2 | [WN-31](WN-31.md), [WN-32](WN-32.md) |
| 38 | [WN-39 · Optimize startup and bundle size](WN-39.md) | P1 | [WN-31](WN-31.md), [WN-32](WN-32.md) |
| 39 | [WN-40 · Create a settings and preferences panel](WN-40.md) | P2 | [WN-01](WN-01.md), [WN-34](WN-34.md), [WN-36](WN-36.md) |
