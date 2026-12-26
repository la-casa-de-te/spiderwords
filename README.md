# Spiderword

Spiderword is a React and TypeScript app for exploring WordNet. It uses Tailwind CSS for styling and Vite for local development and static builds.

## Run locally

Use Node.js v26.15.1 and Python 3.9 or newer. The default build uses Open English WordNet 2024. Import the pinned archive before starting Vite.

```sh
nvm use
npm ci
curl -fL https://en-word.net/static/english-wordnet-2024.xml.gz -o /tmp/spiderword-oewn-2024.xml.gz
python3 scripts/import-wordnet.py /tmp/spiderword-oewn-2024.xml.gz
npm start
```

The importer checks the archive checksum and writes generated files under `public/dictionary/oewn-2024/`. For the captured fixtures, use `npm run dev:sample`. The sample keeps its original search ordering and empty responses, including the explicit **Try ice_cream** option after searching for **ice cream**.

### Import multilingual sources

The optional multilingual pack adds Spanish, Finnish and Italian to the full build. Download the pinned OMW 1.4 archives and run the importer after the English import.

```sh
mkdir -p /tmp/spiderword-omw
for source in omw-es omw-fi omw-iwn; do
  curl -fL "https://github.com/omwn/omw-data/releases/download/v1.4/${source}-1.4.tar.xz" \
    -o "/tmp/spiderword-omw/${source}-1.4.tar.xz"
done
python3 scripts/import-sources.py /tmp/spiderword-oewn-2024.xml.gz /tmp/spiderword-omw
```

See the [source list and join rules](analysis/DATA-PROVENANCE.md#multilingual-sources). The offline download includes the pack when the host serves it.

## Build and preview

```sh
npm run build
npm run preview
```

The full build writes to `dist/`. The captured sample builds separately with `npm run build:sample` and `npm run preview:sample`. Use the full build for distribution. See the [data provenance audit](analysis/DATA-PROVENANCE.md).

Serve the contents of `dist/` at the host root or a directory URL with a trailing slash. Query-based links load the same HTML document with no fallback rewrite. If you support the historic `/gist/wordnet` path, redirect it to the deployment directory and preserve the query string. A missing asset should return a 404. The local browser check includes a minimal example of that host behavior.

To run browser checks, build both variants and run `node scripts/browser-check.mjs` with headless Chrome installed. Set `CHROME_PATH` if Chrome is elsewhere. Set `CHECK_OFFLINE=1` to include the full offline download and offline reload checks. Set `CHECK_SOURCES=1` after importing the multilingual pack to check all three sources.

## Using Spiderword

Search for **dog**, choose a meaning, and select a linked word in the graph to center it and continue exploring. Filter by relationship to jump to links such as parts, similar meanings or antonyms. Search within larger neighborhoods or browse them with **Next** and **Previous**. The exploration trail lets you return to a sense you visited, and the ancestry links lead to broader senses. Browser Back and Forward follow visits and restore the prior result row and scroll position.

- The dictionary matches complete words, phrases and exact release IDs. Typing at least two characters offers up to eight prefix matches. Search results are grouped by part of speech.
- Sense cards show relationship explanations, examples, and immediate neighbor counts. Choose **Show list view** to browse the hierarchy as lists. Copy IDs, download JSON, bookmark senses or pin two branches and see their shared children.
- **Settings** controls appearance, recent searches, shortcuts and the optional offline download. **Help** shows the available shortcuts and explains sense IDs. Below 768px, use **Toggle navigation** to open search and the other navigation actions.
- Search another language with **es:perro**, **fi:koira** or **it:cane**. Open **Words in other languages** on a sense to see linked words and their source IDs. The result cards use the English dictionary glosses.
- **Random word** chooses a distinct headword from the active dictionary and opens its results.

### URLs

| URL | View |
|---|---|
| `/` | Root sense |
| `/?q=dog` | Search results |
| `/?sense=oewn-02086723-n&qFrom=dog` | Selected sense with a retained search term |
| `/?sense=dog.n.01` | Verified legacy alias for the corresponding 2024 sense |

Parameters use URLSearchParams encoding. A supplied `q` takes precedence over `sense`. Other legacy IDs without a verified mapping lead to a recoverable unavailable view. The sample mode continues to use its original IDs.

## Project files

- [Roadmap and progress](tasks/README.md) · [Backlog](TASKS.md) · [Captured responses](CONTENT.md) · [Sense catalog](senses.tsv)
- [App and navigation](src/main.tsx) · [Dictionary runtime](src/dictionary.ts) · [Captured lexicon](src/lexicon.ts) · [Styles](src/styles.css)
- [Original inventory](reference/inventory.tsv) · [Original screenshots](screens/) · [Spiderword evidence](evidence/)

The [reference archive](wordnet-reference.zip) is a historical snapshot. Use the working files for current tasks and setup. The captured site’s dataset release and redistribution permissions remain unverified.

---

## Captured Wordnet Explorer

The remainder of this document describes the [original site](https://camrobjones.com/wordnet) at capture time. Screenshots, colors, endpoint behavior and layout measurements below describe that site. For Spiderword’s current behavior, see [Using Spiderword](#using-spiderword).

Wordnet Explorer lets someone look up a word, choose a specific meaning, and browse how that meaning relates to others. A **lemma** is a word or phrase. A **synset** represents a meaning shared by one or more lemmas. For example, searching for `dog` produces eight choices. The first, `dog.n.01`, groups three names for the animal. Its two parent cards lead to canine and domestic animal. Its 18 child cards include puppy and poodle.

![The dog sense with its ancestry, two parents, definition, linked relationships and more specific senses](screens/05-dog.png)

## Second opinion and planning notes

The [supplied analysis](analysis/SOURCE.md) highlights how hard it can be to interpret the IDs and empty fields. The [evidence comparison](analysis/COMPARISON.md) identifies what the app already provides and maps each suggestion to the [backlog](TASKS.md). WN-15 through WN-25 are proposals, separate from the captured behavior.

## What was captured

The public page returned HTTP 200. Chrome successfully loaded the initial graph, navigated to a child and back through a breadcrumb, searched using Enter and Go, opened a result and followed an inline relation. The capture includes 13 screenshots, 22 search responses, 33 direct sense lookups and 52 page or asset files. The [catalog](senses.tsv) combines 225 distinct sense IDs, with direct lookups taking precedence over duplicates. It joins multiple lemmas or examples with a vertical bar. Use the original JSON for exact array boundaries, order and relationship data.

The sample covers every inline relationship type, all three initial branches, four displayed parts of speech, and empty and long result sets. The site serves data on demand. This is a sample of its vocabulary, not a database export. Linked IDs can lead outside the sample. The Gist home and Synspaces are separate destinations outside this page's scope. Server code, database version and reuse permissions were not established.

## Page walkthrough

### 1. Open the explorer

The persistent white navigation bar has a **Gist** brand link to [Gist home](https://camrobjones.com/gist/), an orange **Wordnet Explorer** link to [the alternate path](https://camrobjones.com/gist/wordnet), and a **Synspaces** link to [the sibling tool](https://camrobjones.com/gist/synspaces). The search box is right aligned on desktop. Its placeholder and accessible name are both **Search**. The submit button reads **Go**.

The client starts in `loading`, requests `entity.n.01`, then switches to `explore`. Only the main content changes. The [loading view](screens/01-loading.png) shows a centered orange spinner, with **Loading...** available to screen readers. The initial request was deliberately delayed for this screenshot.

The [starting view](screens/02-root.png) has a single breadcrumb, no parents, and a noun card headed **entity (entity.n.01)**. The definition describes anything perceived, known or inferred to have a distinct existence. Lemmas contains only entity. Examples has no value. Three cards below it read `abstraction.n.06`, `physical_entity.n.01`, and `thing.n.08`, in that order.

### 2. Browse the graph

- The breadcrumb strip starts each item with a greater-than sign. Ancestors are clickable. The current ID is plain text. The path comes from the record, independent of the route taken to reach it.
- Broader meanings (hypernyms) appear above the main card. Narrower meanings (hyponyms) appear below it. Each node is a full clickable card labeled with the raw ID. A faint straight line connects each to the main card. There are no drag, zoom or expand controls.
- Opening [abstraction](screens/03-child.png) replaces the root with one parent and eight children. Selecting the first breadcrumb returns to entity. A record may have multiple parents even though the trail shows only one path. Dog's trail ends with canine before the selected ID.
- The center card shows the bold orange lemma, parenthesized ID, italic definition, then **Part of Speech**, **Lemmas**, **Examples** and any populated relationship rows. Labels are bold and end in a colon. Lemmas are plain text, with underscores preserved. Examples use double quotes. Multiple entries are separated by semicolons. Empty lemmas disappear. The Examples label remains even when empty.
- The [19 optional relationship rows](CONTENT.md#inline-fields-in-display-order) contain clickable orange IDs. Following `canis.n.01` under Member Holonyms opens [the genus record](screens/06-related.png). Compare [a verb with a Causes link](screens/08-verb.png). Relations are separate from the parent and child graph.
- Holonyms point to larger wholes or groups. Meronyms point to constituents or members. Instance links connect a particular entity with its class. Domain links identify a subject, usage or region, and the corresponding “In” rows list senses associated with that domain.

### 3. Search and select a meaning

Typing alone changes the input. Enter on key release or clicking Go starts a search. The graph and breadcrumb disappear during loading. The [results panel](screens/04-results.png) contains **Results** followed by one clickable row per returned sense. The ID appears above the definition. Only the first row lacks a top divider. The entire row highlights on hover. There is no count, pagination, grouping or automatic selection of a sole match.

Selecting a row starts a fresh lookup by that row's ID, even though search returned detailed records. The query remains visible. Search and graph actions leave the address unchanged. The client has no dedicated back-to-results action. Submitting the retained query again restores the list. Reload initializes the root.

| Check | Observed outcome |
|---|---|
| `dog` and `Dog` | Eight rows each, starting with dog.n.01 and frump.n.01 |
| `run` | 57 rows beginning with run.n.01 and test.n.05 |
| `ice cream` and `ice_cream` | Zero and one result respectively |
| Empty input or `qzxqzxqzx` | Empty array, [heading only](screens/07-empty.png) |
| `spider` | Three senses, starting with spider.n.01 |

## Layout and interaction details

| Element | Source styling |
|---|---|
| Canvas | System sans-serif stack in Chrome, 16px base, translucent black #0000000a over white. Main area 90% wide below 600px and 600px centered from 600px upward. |
| Navigation | White, subtle 0 1px 2px #00000033 shadow. Links #333333, active and hover #ff8500. Go has a dark outline, orange hover outline and text, solid orange pressed state and orange focus ring. |
| Loading | Flex centered inside 88vh. Spinner 50px square, status role. |
| Breadcrumbs | Left aligned, fit-content, #efefef background, 10px padding, 5px right corners, 3px horizontal item margins. Ancestors turn orange on hover. |
| Main card | Wrapper 70% wide with 400px minimum. White surface, 20px padding, 10px margin and radius, same shadow as navbar. Lemma 1.2em, definition 0.9em with 1.2em line height, paragraphs 0.6rem bottom space. |
| Relations | Inline links at 90% opacity, full opacity and underline on hover. Graph rows wrap with space-around and 40px margins. Nodes have 10px padding, margin and radius, white fill, shadow and #ff8800 hover text. |
| Connectors | Pointer-transparent SVG under nodes. Stroke #cccccc88. After rendering, the client measures each element's position plus half its outer dimensions and a 10px margin adjustment. The link layer takes the node container's height. |
| Results | White rounded panel with shadow, 30px vertical margin, 20px padding except 10px bottom. Heading 1.5em. Rows 10px padding, 500 weight ID, light gray hover fill. |

### Narrow screens

Below Bootstrap's 768px navigation breakpoint, **Toggle navigation** reveals the links and search using a Material Icons menu glyph. Compare the [closed menu](screens/09-narrow.png), [open menu](screens/10-menu.png), [results](screens/11-narrow-results.png) and [selected sense](screens/12-narrow-dog.png). The menu stayed open after submission and selection. At 390 × 844 CSS pixels the graph made the document 420px wide, while results fit at 390px. Full-page captures include this overflow.

The HTML lacks a viewport meta tag. [Chrome mobile emulation](screens/13-mobile.png) at the same device size used a 980px layout viewport, showing the desktop arrangement scaled down. These two tests exercise different layouts.

## Data and source map

All requests below are GETs relative to the source origin. The client concatenates input directly into the URL. Reserved characters can change the query. There is no explicit trimming, normalization, encoding, request cancellation or error handler in the page script. A rejected request can leave the spinner active. This is inferred from source and was not induced on the live service.

| Request | Response | Local example |
|---|---|---|
| `/gist/search_lemma?lemma=dog` | Ordered array of sense objects, possibly empty | [Dog results](reference/search/dog.json) |
| `/gist/synset_data?synset_key=dog.n.01` | Single sense object | [Dog detail](reference/synsets/dog.n.01.json) |

Treat IDs as opaque strings. In the samples, `name`, `lemma`, `definition` and `pos` are strings. Displayed parts of speech are Noun, Verb, Adjective and Adverb. Both `a` and `s` occur in adjective IDs. The string arrays `lemmas` and `examples` hold text. The arrays `ancestors`, `hypernyms`, `hyponyms` and all [inline fields](CONTENT.md#inline-fields-in-display-order) hold IDs. Numeric `min_depth` and `max_depth` are present but hidden. For dog these are 8 and 13. Preserve the server's ordering.

- [HTML](reference/wordnet.html) contains the Vue templates, labels, navigation and SVG. [Client script](reference/static/gist/js/wordnet.js) controls requests, view changes and line positioning. [Shared CSS](reference/static/gist/css/gist.css) includes styles for other Gist tools. [Explorer CSS](reference/static/gist/css/wordnet.css) controls this page.
- [Inventory](reference/inventory.tsv) maps original URLs to relative paths under reference, byte lengths and SHA-256 checksums. It includes Bootstrap 4.4.1, jQuery 3.3.1, Popper 1.14.7, Vue 2.6.11, Axios 0.19.2 and js-cookie 2.2.1. Popper came from cdnjs. The Explorer script does not directly use cookies.
- [Font declarations](reference/static/fonts/fonts.css) include Source Sans Pro, Jaldi and Libertinus Serif. [Menu icons](reference/static/google-mdc/icons.css) use a separate font. [Manifest](reference/static/favicon_io/site.webmanifest) and PNG icons are in the favicon folder. The graph is HTML and SVG, with no separate illustration files.
- The saved HTML retains original absolute-root paths and live API references. It is source evidence, not a standalone offline app. Review applicable licenses before redistributing the files or data.
