# Philosophy Map

**From Kant and Wittgenstein to machine minds.** An interactive study map of philosophy, mainly Western, with the Indian, Chinese and Arabic–Persian traditions in outline: thinkers, concepts, questions, schools and books, linked by labelled connections. It is built around one line of thought: how Kant and Wittgenstein draw the limits of thought and language, and what those limits mean for current debates about minds and machines.

**Open the map:** https://moutinholmc.github.io/philosophy-map/

![Hubert Dreyfus selected: bridges to Wittgenstein on rules, Heidegger and Merleau-Ponty](docs/screenshot.png)

## What is in it

- **200 nodes and 496 labelled connections**, from the Upanishads, Confucius and Thales to current work on language models. Critiques and oppositions are drawn in red. A Tradition filter shows the Indian, Chinese and Arabic–Persian nodes on their own.
- **Kant's Critique of Pure Reason:** reading guides to the A (1781) and B (1787) prefaces, a concept chain and the 13 core concepts to rebuild from memory, a German–English glossary, and in-depth pages: the architecture of the Critique, the faculties, the four kinds of judgment, space and time, the categories, transcendental idealism, the ideas of reason and the antinomies.
- **Wittgenstein:** life and works in order, reading guides to the Tractatus and the Investigations, concept chains for both, early against late, a glossary, and in-depth pages on why he changed his mind, saying and showing, Wittgenstein and Kant, and following a rule.
- **Mind and AI:** Turing, Searle, Dreyfus, functionalism, the computational theory of mind, symbol grounding, embodied and extended mind, the hard problem, predictive processing, and recent work on whether language models understand or could be conscious.
- **20 bridges**, drawn as dashed gold lines, each with a note and a reference: from Descartes's language test, Hobbes's "reason is reckoning" and Leibniz's mill to the Chinese Room, from Kant's "thoughts without content are empty" to symbol grounding, from Wittgenstein's rule-following regress to Dreyfus, and from La Mettrie's man-machine and Peirce's logical machines to the question whether machines think. A bridge is a parallel or an influence, not a claim that the older author was writing about computers.
- **Parallels and turning points:** 26 annotated connections across the rest of the map, among them al-Ghazali anticipating Hume on causation, Avicenna's floating man and Descartes's cogito, the Buddhist no-self and Hume's bundle, Zhuangzi's butterfly and Descartes's dream, Hume waking Kant, Russell's letter to Frege, Moore's hands and Wittgenstein's hinges, Quine against the analytic–synthetic distinction, Socrates disappointed by Anaxagoras, Voltaire and Rousseau on the Lisbon earthquake, Bergson against Einstein on time, and Einstein against Kant on geometry.
- **Guided routes** (including "The limits of thought", "Can machines think?", "Beyond the West" and "Lisbon, 1755: why is there evil?"), a timeline, visual maps of arguments, a browser of deep questions, and **Relate ideas**, which finds how two or more ideas connect.
- **Links to a node:** add `#n=<id>` to the address, for example [`#n=turing`](https://moutinholmc.github.io/philosophy-map/#n=turing).

## Sources and accuracy

Every node can be checked against a text. Kant is cited by A/B page, Wittgenstein by proposition (Tractatus) or section (Investigations), and other works by full citation; thinkers list their key works; some nodes link to the Stanford Encyclopedia of Philosophy or to the paper itself. Quotations are short, and taken from public-domain texts where possible (the German originals of Kant and Wittgenstein, Lovelace, Hobbes); longer passages are paraphrased with exact references. Positions of living authors are summarised with a source. The validator refuses a node with no locator, works or source.

Dates and coverage of the history were checked against A. C. Grayling, *The History of Philosophy* (Penguin, 2019), Bertrand Russell, *A History of Western Philosophy* (1945), Will Durant, *The Story of Philosophy* (rev. ed. 1933) and, for the scholastics, Paul J. Glenn, *The History of Philosophy* (1929). They are listed, by chapter where useful, as further reading on the nodes they cover; none of their text is reproduced; approximate dates are marked “c.”. The Indian, Chinese and Arabic–Persian nodes are an outline for orientation, not an account of those traditions.

Found an error, a missing reference or a weak bridge? Please open an issue or a pull request. Corrections are the most useful contribution.

## How it was made

The map started as a study aid for my PhD coursework in philosophy at NOVA FCSH (Lisbon), on Kant's Critique of Pure Reason and on Wittgenstein. It was built with [Claude](https://claude.ai) (Anthropic): I chose the scope, structure and sources; Claude wrote most of the code and drafted most of the text. The references on each node are there so that every claim can be checked. It is not course material and has not been reviewed by any teacher.

— Luís Moutinho

## Run it locally

No install is needed to use it: open `docs/index.html` in a browser (it loads d3 and fonts from a CDN).

To change content, edit the JSON in `data/` and rebuild:

```sh
node tools/validate.mjs   # check ids, links and sources
node tools/build.mjs      # writes docs/index.html (styles, data and app inlined)
```

Node 18 or later; no dependencies. A browser test is in `tests/smoke.py` (Playwright). See [CONTRIBUTING.md](CONTRIBUTING.md) and [data/README.md](data/README.md) for the data format.

## Layout

```
data/        content: nodes, connections, glossary, guides, chains, maps, routes, in-depth pages
src/         index.html template, styles.css, app.js (d3 force layout on a canvas)
tools/       validate.mjs, build.mjs
tests/       smoke.py (Playwright)
docs/        the built page, served by GitHub Pages
```

## Licence

Code: [MIT](LICENSE). Text and data in `data/`: [CC BY 4.0](LICENSE-CONTENT.md).

To cite: Moutinho, L. (2026). *Philosophy Map* (version 2.2.0). https://github.com/moutinholmc/philosophy-map
