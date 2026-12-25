# Explorer verification

The [browser regression script](../scripts/browser-check.mjs) exercises the production and sample builds using headless Chrome and a loopback static server. The [standard suite](../tests/lexicon.test.mjs) validates captured fixture integrity and the original ordered search and lookup behavior.

- The full build opened the root, the legacy dog link, encoded search queries and an unknown sense. The server redirected the historical path with its query, served JavaScript and CSS with their proper types, and returned 404 for a missing asset.
- Search returned eight dog senses. Back restored the focused result and Forward reopened the detail. Keyboard autocomplete selected a suggestion, and two random actions returned different terms. An injected 503 showed the retry view and retry loaded the intended sense.
- The sample rendered two folded and twenty expanded lines on dog, 181 lines on the expanded tree, and three after returning to the root. Dog fit a 390 CSS-pixel viewport and showed unavailable targets. Two pinned parents identified dog as their shared child.
- The interactive root graph exposed all three edges and responded to zoom and fit controls. The [desktop graph capture](../evidence/browser/root-graph.png) and [narrow sample capture](../evidence/browser/sample-dog-mobile.png) show the two graph presentations.
- Bookmarks opened and restored focus after Escape. Denied clipboard access offered the exact sample dog ID as selectable text. The dog JSON export matched its captured record. Theme changes persisted across navigation. The main light and dark body text pairs measured 13.84:1 and 14.38:1. The corresponding focus outlines against the page measured 5.10:1 and 8.91:1. These checks cover representative pairs.
- The complete release downloaded to a temporary browser profile. Chrome then loaded a search and the selected dog sense with its network disabled.

## Startup and data transfer

Chrome 159 on a 16 GB Apple M4 Mac mini, 1280 × 800 CSS-pixel viewport, local gzip-compressed static server. Browser HTTP caching was disabled and offline storage was empty for the online runs. Time is the first 30 ms polling interval in which the expected heading was visible.

| Entry | Compressed app JavaScript | Compressed lexical payload | Lexical requests | Time to usable view |
|---|---:|---:|---:|---:|
| Root | 59 KB | 23 KB | 2 | 52 ms |
| Direct dog link through the historical redirect | 59 KB | 22 KB | 2 | 42 ms |
| Dog search | 59 KB | 103 KB | 10 | 40 ms |

The pre-change build bundled the captured sample into an approximately 385 KiB uncompressed startup script. The new script is approximately 176 KiB uncompressed. Comparable pre-change compressed transfer and timing measurements were not collected. Use 65 KB compressed JavaScript, 30 KB of lexical data for root or direct dog and 120 KB for dog search as local regression budgets. Loopback timings do not establish a mobile or wide-area-network budget.

## Remaining acceptance checks

- Additional keyboard, touch, storage-denial and overlapping request cases remain in the task checklists.
- Branch comparison uses parallel lists. The radial comparison prototype and the wider multi-parent accessibility review remain open.
- The offline worker caches the app shell with its dictionary release and retains the last complete cache during an interrupted update. Multi-release upgrade and cancellation tests across browser restarts remain open.
- The local hosting check covers the documented redirect. No public host was specified or deployed.

## Multilingual source checks

With `CHECK_SOURCES=1 CHECK_OFFLINE=1`, Chrome confirmed that an English sense page made no supplemental requests before opening **Words in other languages**. The dog sense then showed Spanish `perro`, Finnish `koira` and Italian `cane`. Each prefixed search returned the dog sense, and Italian autocomplete included `it:cane`. After the offline download and disabling the network, Chrome opened `fi:koira`, selected dog, and displayed the cached Italian word on its detail page.
