import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { checkButtons, checkCard, validateHomeCatalogue } from './validate-home.mjs';

const home = await readFile(new URL('../_site/index.html', import.meta.url), 'utf8');

test('the home keeps the master structure and renders every catalogue from data', () => {
  validateHomeCatalogue(home);
  assert.throws(() => validateHomeCatalogue(home.replace('<details class="work" id="progetti">', '<details class="work" id="progetti" open>')), /collapsed/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="place place-modding" href="#panel-modding">', '<a class="place place-modding" href="/projects/">')), /four places/);
  assert.throws(() => validateHomeCatalogue(home.replace(/<strong class="result-value">\d+<\/strong>/, '<strong class="result-value">9</strong>')), /Software tiles/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a href="/uses/">', '<a href="/uses/" aria-current="page">')), /current/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="footer-home" href="/">', '<a class="footer-home" href="#main">')), /signature/);
  assert.throws(() => validateHomeCatalogue(home.replace('<span class="card-stack">Python · PySide6 · Qt Quick</span>', '<span class="card-stack">Python · CustomTkinter</span>')), /panacea stack/);
});

test('the home rejects V2 and R1 components', () => {
  for (const name of ['masthead', 'register-row', 'filter-chips', 'register-tabs', 'tavola', 'portfolio-cta']) {
    assert.throws(() => validateHomeCatalogue(home.replace('</main>', `<div class="${name}"></div></main>`)), new RegExp(name));
  }
});

test('home links reach existing pages, never the legacy portfolio or the old projects page', () => {
  const legacy = '<a href="https://falker47.github.io/Nexus-portfolio/">Portfolio</a>';
  assert.throws(() => validateHomeCatalogue(home.replace('</main>', legacy + '</main>')), /new pages/);
  assert.throws(() => validateHomeCatalogue(home.replace('</main>', '<a href="/projects/">Progetti</a></main>')), /Unknown internal page/);
  assert.throws(() => validateHomeCatalogue(home.replace('href="/projects/social-viewer/"', 'href="/projects/missing/"')));
});

test('the projects open in a new tab, the pages of the site in theirs', () => {
  assert.throws(() => validateHomeCatalogue(home.replace(/(<p class="card-links"><a href="[^"]+"[^>]*?) target="_blank"/, '$1')), /new tab/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="result" href="/research/">', '<a class="result" href="/research/" target="_blank" rel="noopener" aria-describedby="new-tab">')), /new tab/);
});

test('external actions show their platform mark; other actions keep an arrow', () => {
  // V5: the first GitHub mark of a card button (the "Su di me" repositories tile has one too).
  assert.throws(() => validateHomeCatalogue(home.replace(/(<p class="card-links">[^]*?)<svg class="brand brand-github"[^>]*><use href="#brand-github"\/><\/svg>/, '$1')), /mark/);
  assert.throws(() => validateHomeCatalogue(home.replace(/<a href="(https:\/\/www\.nexusmods\.com[^"]+)" data-brand="nexusmods"/, '<a href="$1"')), /brand/);
  assert.throws(() => validateHomeCatalogue(home.replace('<use href="#icon-arrow-ne"/>', '<use href="#icon-arrow-right"/>')), /arrow/);
  // V4: the mark leads the label, the arrow ends it, and a card has at most three buttons.
  assert.throws(() => validateHomeCatalogue(home.replace(/(<p class="card-links">\s*<a [^>]*>)(<svg class="brand [\w-]+"[^>]*><use href="#brand-[\w-]+"\/><\/svg>)(Play Store|GitHub|Nexus)/, '$1$3$2')), /mark first, arrow last/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<a href="https:\/\/profgecko\.vercel\.app\/"[^>]*>)([^]*?)(<svg class="icon[^"]*"[^>]*><use href="#icon-arrow-ne"\/><\/svg>)(<\/a>)/, '$1$3$2$4')), /mark first, arrow last/);
  const row = home.match(/<p class="card-links">([^]*?)<\/p>/g).find(markup => markup.includes('data-brand="googleplay"') && markup.includes('icon-arrow-ne'));
  assert.doesNotThrow(() => checkButtons(row, 'Camaleonte'));
  assert.throws(() => checkButtons(row + row, 'Camaleonte twice'), /one to three buttons/);
  // The first button of a card has its name on it, the others only the mark of their platform.
  assert.doesNotThrow(() => checkCard(row, 'Camaleonte'));
  assert.throws(() => checkCard(row.replace(/<span class="sr-only">GitHub · [^<]+<\/span>/, 'GitHub'), 'Camaleonte'), /the others their mark/);
  assert.throws(() => checkButtons('<p class="card-links"></p>', 'Empty'), /one to three buttons/);
});

test('every count is the same tile: object or mark, number, label, and an arrow only on links', () => {
  assert.throws(() => validateHomeCatalogue(home.replace(/(<img class="result-thing"[^>]*\/)controller(\.webp)/, '$1puzzle$2')), /has its object/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<a class="result" href="\/research\/">)<svg class="brand brand-arxivmark"[^]*?<\/svg>/, '$1')), /tile parts/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<button type="button" class="picker-toggle result cat-mod"[^>]*>[^]*?)(<\/button>)/, '$1<span class="result-arrow" aria-hidden="true">→</span>$2')), /tile arrow/);
  assert.throws(() => validateHomeCatalogue(home.replace(/<span class="result-arrow" aria-hidden="true">↗<\/span>(<\/a>)/, '$1')), /tile arrow/);
});

test('the Lessons tab has the text, the ratings of the portals, the action and the reviews', () => {
  assert.throws(() => validateHomeCatalogue(home.replace('<strong class="intro-title">', '<strong>')), /title opens the text/);
  assert.throws(() => validateHomeCatalogue(home.replace('/assets/images/superprof.png', '/assets/images/letuelezioni.png')), /Superprof logo/);
  assert.throws(() => validateHomeCatalogue(home.replace('<div class="rail rail-praise">', '<div class="rail">')), /reviews close the tab/);
  assert.throws(() => validateHomeCatalogue(home.replace('<ul class="rail-track" tabindex="0"', '<ul class="rail-track"')), /reviews close the tab/);
  const praise = home.match(/<div class="rail rail-praise">[^]*?<\/ul>/)[0];
  assert.throws(() => validateHomeCatalogue(home.replace(praise, praise.replace(/<li>[^]*?<\/li>/, ''))), /One bubble per review/);
});

test('the Modding tab lists every published mod with its own numbers and picture rule', () => {
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="result nexus-total"', '<a class="result"')), /Nexus total/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<strong><span data-i18n-number=")(\d+)(")/, (_, start, value, end) => start + (Number(value) + 1) + end)), /counts/);
  assert.throws(() => validateHomeCatalogue(home.replace('<b class="cover-badge">IT</b>', '')), /IT badge/);
  assert.throws(() => validateHomeCatalogue(home.replace('href="https://github.com/falker47/HogwartsLegacy-SaveEditor"', 'href="https://github.com/falker47"')), /repository/);
});

test('the Research tab shows every result as a project card with its scene', () => {
  // V5: the papers are project cards in a rail.
  assert.throws(() => validateHomeCatalogue(home.replace('<div class="rail rail-papers">', '<div class="paper-cards">')), /rail/);
  assert.throws(() => validateHomeCatalogue(home.replace('/assets/research/scene-nc.svg', '/assets/research/scene-i.svg')), /scene/);
  assert.throws(() => validateHomeCatalogue(home.replace('<span class="card-stack">arXiv 2609.13630</span>', '<span class="card-stack">arXiv 2609.1363</span>')));
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="result" href="/research/">', '<a class="result" href="https://arxiv.org/">')), /paper count/);
});

test('Su di me is a journey over six islets, with the facts from data and one card per certificate', () => {
  assert.throws(() => validateHomeCatalogue(home.replace('<span data-i18n="factPapers">articoli su arXiv</span>', '<span data-i18n="factPapers">articoli</span>')), /Facts/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="fact fact-research" href="#ricerca">', '<a class="fact fact-research" href="/research/">')), /Facts/);
  assert.throws(() => validateHomeCatalogue(home.replace(/<a class="fact fact-tutoring"[^]*?<\/a>/, '')), /Facts/);
  assert.throws(() => validateHomeCatalogue(home.replace('<a class="fact fact-tutoring" href="#panel-teaching">', '<a class="fact fact-tutoring" href="/lessons/">')), /Facts/);
  const [, path, work] = home.match(/<article class="about-row">[^]*?<\/article>/g);
  assert.throws(() => validateHomeCatalogue(home.replace(path + work, work + path)), /order/);
  // An islet waits for the section to open, and so does what only the script moves.
  assert.throws(() => validateHomeCatalogue(home.replace('<img loading="lazy" src="/assets/about/studi-640.webp"', '<img src="/assets/about/studi-640.webp"')), /studi picture/);
  assert.throws(() => validateHomeCatalogue(home.replace('<div class="trip-world" aria-hidden="true" hidden>', '<div class="trip-world" aria-hidden="true">')), /little man/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<div class="about-nav"[^>]*) hidden>/, '$1>')), /hidden until the script/);
  assert.throws(() => validateHomeCatalogue(home.replace(/<button type="button" class="about-chapter"><i><\/i><span data-i18n="teachingTitle">[^<]+<\/span><\/button>/, '')), /One stop for each chapter/);
  assert.throws(() => validateHomeCatalogue(home.replace('<div class="about-content">', '<div class="about-content"><p class="philosophy">Il mio obiettivo</p>')), /identity strip|old section/);
  // The profile links are in the footer; the identity strip has #contatti and its platform marks.
  assert.throws(() => validateHomeCatalogue(home.replace('<div class="trip-world"', '<nav class="about-actions"></nav><div class="trip-world"')), /footer/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<footer class="site-footer wrap">[^]*?)<a href="\/research\/">[^]*?<\/a>/, '$1')), /Footer links/);
  assert.throws(() => validateHomeCatalogue(home.replace(/ data-brand="linkedin"([^>]*)><svg class="brand brand-linkedin"/, '$1><svg class="icon"')), /Card marks/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<img src="\/assets\/certifications\/[^"]+-thumb-300\.webp" srcset=")[^"]+/, '$1x.webp 300w')), /./);
  assert.throws(() => validateHomeCatalogue(home.replace(/<li style="--i:9"[^]*?<\/li>/, '')), /One card per certificate/);
  assert.throws(() => validateHomeCatalogue(home.replace(/(<p class="fact fact-path">[^]*?<strong class="fact-value">)\d+/, '$199')), /Certificate count/);
});

test('the four tabs of the projects are islets on the same path', () => {
  assert.throws(() => validateHomeCatalogue(home.replace('src="/assets/about/modding-640.webp"', 'src="/assets/about/lavoro-640.webp"')), /islet/);
  assert.throws(() => validateHomeCatalogue(home.replace('<span class="tabs-walker" aria-hidden="true">', '<span class="tabs-walker">')), /little man of the tabs/);
});
