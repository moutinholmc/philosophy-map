# Data format

All content is in these JSON files. `tools/validate.mjs` checks them; `tools/build.mjs` inlines them into `docs/index.html` as `window.PM_DATA`, keyed by file name.

## nodes.json

A list of nodes.

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | Lower case letters, digits and `_`. Used in links: `#n=<id>` |
| `name` | yes | Display name |
| `type` | yes | `philosopher` (any thinker), `concept`, `question`, `school` or `book` (books and papers) |
| `domain` | yes | Used by the Domain filter, e.g. `Epistemology`, `Mind & AI` |
| `desc` | yes | One paragraph |
| `period` | no | Used by the Period filter, e.g. `Enlightenment`, `Contemporary` |
| `ref` | see below | Where to find it in the text: A/B pages for Kant, proposition or § for Wittgenstein, a full citation otherwise |
| `works` | see below | Key works, for thinkers |
| `sources` | see below | List of `{ "t": title, "u": "https://…" }`, for secondary sources or the paper itself |
| `years` | no | `[born, died]`, or `[born, null]` for living authors; negative numbers are BCE |
| `circa` | no | `true` if the years are approximate; shown as “c.” |
| `short` | no | Short label for the timeline, e.g. `Avicenna` for “Ibn Sina (Avicenna)”; default is the last word of `name` |
| `tradition` | no | `Indian`, `Chinese`, `Arabic–Persian`…; used by the Tradition filter. Default `Western` |
| `impact` | no | One sentence, for thinkers |
| `concepts`, `questions` | no | Short tags shown in the panel |
| `de`, `en` | no | The German term and its English rendering |

Every node except a `question` needs at least one of `ref`, `works` or `sources`.

## edges.json

A list of labelled connections: `{ "s": source id, "t": target id, "rel": "influences" }`. Relations listed in `meta.json` under `critical` (challenges, critiques, opposes…) are drawn in red.

A connection may carry a `"note"`: a sentence on what the parallel, anticipation or turning point is, with a reference. Noted connections are listed under “Parallels and turning points” and marked in the panel.

A **bridge** links the classic map to the mind-and-AI debate and is drawn as a dashed gold line: add `"bridge": true` and a `"note"` saying what the parallel or influence is, with a reference.

## The other files

| File | Contents |
|---|---|
| `glossary.json` | `{ de, en, ref, id, note, c }`; `c: "wit"` puts a row in the Wittgenstein glossary, otherwise Kant |
| `guides.json` | Reading guides, each a list of `{ ref, id, title, gist }`: `kantA`, `kantB` (the two prefaces), `tlp`, `pi`, `witLife` |
| `chains.json` | Concept chains `kant`, `tlp`, `pi`: steps `{ label, node, ref, a (answer), r (question leading on), pre }`; `kant.core` adds `n` and `blk` (block) |
| `deep.json` | In-depth pages: `entries` keyed by page id, each `{ node, title, lead, where, reading: [{ t, u }], html }`; `alias` maps a node id to a page |
| `books.json` | `{ id, title, cite, purpose, parts: [{ ref, title, node, note }], notes }` |
| `maps.json` | Visual maps: `rows` (and optional `top`, `cols`) of cells `{ t, s, k, node }`; `k` is a colour key |
| `pathways.json` | Guided routes: `{ title, steps: [{ id, type, label, note }] }` |
| `questions.json` | Deep questions: `categories`, and `items` of `{ id, c, q, n: [[node id, note], …] }` |
| `wittgenstein.json` | `compare` (early against late: `{ t, e, l, a, b }`) and `same` (what stays constant) |
| `meta.json` | Title, version, licence, and the list of critical relations |
