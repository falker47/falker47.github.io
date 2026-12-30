# Research results in place: design and plan

Approved by Maurizio on 30/12/2026, in chat. One session, task by task.

**Goal:** the two views of the research stop repeating each other, a result opens in place of the tiles with a movement
that says where it comes from, and its first key is the paper.

**Approaches considered for the opening:** (a) the panel takes the place of the board and the clicked tile grows into it
(chosen: no jump down the page, one screen); (b) the panel stays below the tiles with a fade (the jump stays);
(c) a dialog over the page (loses the address of each result and the no-script page).

## Constraints

- No library: `:target` and `:has()` open and close, `document.startViewTransition` only adds the movement. Without
  scripts, without support or with reduced motion the result opens at once.
- Every address keeps working: `#paper-…`, `#oeis-…`, `#ringmin`, `#riproducibilita`.
- An open result and its keys are in the first screen at 390×664, 768×1024, 1280×720 and 1440×900.
- Strings in both dictionaries; names of platforms (GitHub, Zenodo) are not translated.

## Review focus

- Back and forward of the browser, and a direct link to a result: the right view, at the top of the page.
- A double click or a second click while the tile is still moving.
- Turning a phone, or resizing the window, with the second or third tab open.
- The two Ringmin papers, whose figure is not the scene of their tile.
- The longest title and the longest text (paper NC) on a small phone, in both languages.

## Tasks

1. **Reviews.** `src/styles/sections.css`: the two arrows of `.rail-praise` go from 42×36 to 34×30 px, same centre line,
   target still 48×48. Check: `scripts/qa/interactions.mjs` measures key and target.
2. **Home cards.** `resultCard` in `src/pages/home/work.mjs`: first key "Dettagli" to `/research/#<anchor>`
   (`results` in `src/pages/research.mjs` holds the anchors), then arXiv or OEIS and GitHub as marks.
   Check: `checkResearch` in `scripts/validate-home.mjs`.
3. **Panel.** `panel` in `src/pages/research.mjs`: the title of the paper as text; `.detail-links` with the keys, always in
   view: "Leggi il PDF" (`arxiv.org/pdf/<id>`), "Pagina arXiv", then GitHub and Zenodo or "Programmi e dati";
   for the OEIS "Apri la voce OEIS" and GitHub. The names of the three pages show on a phone alone (Maurizio,
   30/12/2026); from 600 px the three texts are all in view with the figure. Check: `scripts/test-detail-pages.mjs`.
4. **Opening.** `src/styles/research.css` and `src/client/components.js`: the board gives its place to the open result;
   card, picture and title carry a `view-transition-name`. Check: `researchPage` in `scripts/qa/interactions.mjs`
   with motion on, plus the first screen of every open result in `scripts/qa/release-layout.mjs`.
5. **Wrap up.** `AGENTS.md`, `/simplify`, the whole QA, screenshots for Maurizio. No merge before his yes.
