# Contributing

Corrections are the most useful contribution: a wrong page reference, a misattributed view, a weak bridge, a missing key work.

## Reporting

Open an issue with the node (its name, or the `#n=<id>` link), what is wrong, and a source for the correction.

## Changing content

1. Edit the JSON in `data/`. The format is described in [data/README.md](data/README.md).
2. Run `node tools/validate.mjs`. It checks ids, links between files, sources and URLs.
3. Run `node tools/build.mjs` to rebuild `docs/index.html`, and open it to check the change.
4. Open a pull request with both the data change and the rebuilt page.

## Content rules

- **Every node must be checkable.** Give a text locator in `ref` (Kant by A/B page, Wittgenstein by proposition or §, other works by full citation), key works in `works`, or links in `sources`. Questions are exempt.
- **Quote briefly.** Prefer public-domain texts (originals, or old translations); otherwise paraphrase and give the exact reference.
- **State living authors' views with a source**, and with care: they may read it.
- **A bridge (`"bridge": true`) needs a note** saying what the parallel or influence is and where it is stated. A bridge is not a claim that an older author anticipated computers.
- **English text, German terms.** Terms go in `de` and `en`.

## Code

`src/app.js` draws the graph with d3 on a canvas and renders the panels. No framework and no build dependencies. `tests/smoke.py` runs the page in Chromium with Playwright; please run it for any code change.
