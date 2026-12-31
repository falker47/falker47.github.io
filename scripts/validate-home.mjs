import assert from 'node:assert/strict';
import projects from '../data/projects.json' with { type: 'json' };
import featured from '../data/mods.json' with { type: 'json' };
import nexus from '../data/nexus-mods.json' with { type: 'json' };
import research from '../data/research.json' with { type: 'json' };
import tutoring from '../data/tutoring.json' with { type: 'json' };
import certificates from '../data/certifications.json' with { type: 'json' };
import identity from '../data/profile.json' with { type: 'json' };
import snapshot from '../data/nexus-downloads.json' with { type: 'json' };
import italianCopy from '../data/i18n/it.json' with { type: 'json' };
import { decode, tags } from './qa/site.mjs';
import { routes } from '../src/routes.mjs';
import { aggregateRating, formatScore } from '../src/lib/rating.mjs';
import { newTab } from '../src/partials/components.mjs';
import { sceneFile, sceneKeys } from '../src/partials/scenes.mjs';

// The V3 home: header bar, hero, "Chi sono" and "I miei progetti". Every project,
// published mod and paper is rendered inside the page and read back from the data here.
const text = markup => decode(markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
const visible = projects.filter(item => !item.hidden).sort((a, b) => a.order - b.order);
const pages = new Set(routes.map(route => route.path));
const italian = value => new Intl.NumberFormat('it-IT').format(value);
const hrefs = markup => tags(markup).filter(node => node.name === 'a').map(node => node.attrs.href);
const panel = (source, id) => {
  const match = source.match(new RegExp('<section class="work-panel" id="panel-' + id + '"[^]*?(?=<section class="work-panel"|</div></div></details>)'));
  assert.ok(match, 'Missing panel ' + id);
  return match[0];
};
const cards = markup => [...markup.matchAll(/<li class="card[^"]*">([^]*?)<\/li>/g)].map(match => match[1]);
const groups = markup => [...markup.matchAll(/<section class="picker-group" data-group="([\w-]+)"[^>]*>([^]*?)<\/section>/g)]
  .map(([, id, body]) => ({ id, body }));
const toggles = markup => [...markup.matchAll(/<button type="button" class="picker-toggle result cat-([\w-]+)" data-group="([\w-]+)" aria-pressed="(true|false)">([^]*?)<\/button>/g)]
  .map(([, colour, id, pressed, body]) => ({ colour, id, pressed, label: text(body) }));
// Each card button: its destination, its platform mark (V4) or the arrow icon it keeps.
const buttons = markup => [...markup.matchAll(/<a href="([^"]+)"([^>]*)>([^]*?)<\/a>/g)]
  .map(([, href, attrs, body]) => ({ href, brand: /data-brand="([\w-]+)"/.exec(attrs)?.[1] ?? null,
    mark: /href="#brand-([\w-]+)"/.exec(body)?.[1] ?? null, arrow: /href="#icon-(arrow-[\w-]+)"/.exec(body)?.[1] ?? null,
    leads: body.startsWith('<svg class="brand '), small: /^<svg class="brand [^]*?<\/svg><span class="sr-only">[^<]+ · [^<]+<\/span>$/.test(body), ends: /<svg class="icon[^"]*"[^>]*><use href="#icon-arrow-[\w-]+"\/><\/svg>$/.test(body) }));
const expectedBrand = href => {
  const host = /^https:\/\/([^/]+)/.exec(href)?.[1] ?? '';
  return [['github.com', 'github'], ['play.google.com', 'googleplay'], ['nexusmods.com', 'nexusmods'], ['arxiv.org', 'arxivmark'],
    ['zenodo.org', 'zenodo'], ['orcid.org', 'orcid'], ['oeis.org', 'oeis'], ['linkedin.com', 'linkedin']].find(([name]) => host === name || host.endsWith('.' + name))?.[1] ?? null;
};
// One to three buttons: the platform mark leads the label, the arrow of any other link ends it. In a card the first
// button has its name on it and each other one is the mark of its platform, named for screen readers.
const things = { app: 'telefono', game: 'controller', tool: 'cassetta', mod: 'puzzle', translation: 'pergamena' };
const thingsIn = markup => [...markup.match(/<div class="picker-bar"[^]*?<\/div>/)[0].matchAll(/<img class="result-thing" loading="lazy" src="\/assets\/about\/([\w-]+)\.webp"[^>]* alt="">/g)].map(match => match[1]);
export function checkCard(markup, label) {
  checkButtons(markup, label);
  assert.deepEqual(buttons(markup).map(button => button.small), buttons(markup).map((_, index) => index > 0), label + ': the first button has its name, the others their mark');
}
export function checkButtons(markup, label) {
  const list = buttons(markup);
  assert.ok(list.length >= 1 && list.length <= 3, label + ': one to three buttons');
  for (const button of list) {
    assert.ok(button.mark ? button.leads && !button.ends : button.ends && !button.leads, label + ': ' + button.href + ' mark first, arrow last');
    const brand = expectedBrand(button.href);
    assert.equal(button.brand, brand, label + ': ' + button.href + ' brand');
    assert.equal(button.mark, brand, label + ': ' + button.href + ' mark');
    assert.equal(button.arrow, brand ? null : /^[/#.]/.test(button.href) ? 'arrow-right' : 'arrow-ne', label + ': ' + button.href + ' arrow');
  }
}

// V4: every count tile has the same parts in the same order: its drawing, emblem or mark, the number
// and the label; a linked tile ends with its arrow, a toggle has none.
function checkTiles(markup, label, expected) {
  const tiles = [...markup.matchAll(/<(a|button) [^>]*class="(?:picker-toggle )?result\b[^"]*"[^>]*>([^]*?)<\/\1>/g)];
  assert.equal(tiles.length, expected, label + ' tiles');
  for (const [, tag, body] of tiles) {
    assert.match(body, /^(?:<img class="(?:result-thing|platform-logo)"[^>]*>|<svg class="brand [\w-]+"[^]*?<\/svg>)<span class="result-body"><strong class="result-value"[^>]*>[^]*?<\/strong><span class="result-label">/, label + ' tile parts');
    assert.equal(body.endsWith('<span class="result-arrow" aria-hidden="true">→</span>') || body.endsWith('<span class="result-arrow" aria-hidden="true">↗</span>'), tag === 'a', label + ' tile arrow');
  }
}

function checkStructure(source) {
  for (const removed of ['masthead', 'register-row', 'register-tabs', 'filter-chips', 'tavola', 'sheet-frame', 'portfolio-cta', 'project-gallery', 'more-certificates']) {
    assert.ok(!new RegExp('class="[^"]*\\b' + removed + '\\b').test(source), 'Home must not render ' + removed);
  }
  const header = source.match(/<header class="site-header">[^]*?<\/header>/)?.[0];
  assert.ok(header, 'The header bar opens the home');
  assert.deepEqual(hrefs(header.match(/<nav class="site-nav"[^]*?<\/nav>/)[0]), ['#progetti', '/research/', '#chi-sono', '/uses/'], 'Header links: the two home sections and the research page, then /uses/');
  assert.ok(!header.includes('aria-current'), 'No header link is current on the home');
  assert.match(header, /<button class="menu-button" type="button" aria-expanded="false" aria-controls="site-nav"/, 'Phone menu button');
  // The first screen (26/12/2026): the motto, then the approved island, whose four places open their tab.
  const hero = source.match(/<section class="hero wrap" [^]*?<\/section>/)[0];
  assert.match(hero, /^<section class="hero wrap" aria-label="Maurizio Falconi">\s*<div class="hero-lead"><h1>/, 'The motto opens the first screen');
  const picture = tags(hero).filter(node => node.name === 'img');
  assert.deepEqual(picture.map(({ attrs }) => [attrs.src, attrs.width, attrs.height, attrs.fetchpriority, decode(attrs.alt)]),
    [[identity.island.src, String(identity.island.width), String(identity.island.height), 'high', identity.island.alt.it]], 'The island is the one picture of the first screen');
  assert.deepEqual(tags(hero).filter(node => node.name === 'source').map(({ attrs }) => [attrs.type, attrs.srcset]),
    [['image/avif', identity.island.variants.map(variant => variant.src + ' ' + variant.width + 'w').join(', ')]], 'The island is served as AVIF, with a WebP for older browsers');
  assert.deepEqual([...hero.matchAll(/<a class="place place-(\w+)" href="([^"]+)"><span class="place-name"><span data-i18n="(\w+)">([^<]+)<\/span>/g)].map(match => [...match.slice(1, 4), decode(match[4])]),
    [['software', 'softwareTitle'], ['modding', 'moddingTitle'], ['research', 'researchTitle'], ['teaching', 'teachingTitle']].map(([id, key]) => [id, '#panel-' + id, key, italianCopy[key]]), 'The four places of the island open their tab');
  assert.match(source, /<details class="about" id="chi-sono"[ >]/);
  assert.match(source, /<details class="work" id="progetti"[ >]/);
  assert.equal([...source.matchAll(/<details class="(?:about|work)"/g)].length, 2, 'two collapsed disclosures');
  assert.ok(!/<details class="(?:about|work)"[^>]*\bopen\b/.test(source), 'Both disclosures start collapsed');
  const tabs = [...source.matchAll(/<button id="tab-([\w-]+)" role="tab"/g)].map(match => match[1]);
  assert.deepEqual(tabs, ['software', 'modding', 'research', 'teaching']);
  // Each tab is an islet of "Su di me" on the same path (Modding has its own forge); the pictures are decorative.
  assert.deepEqual([...source.matchAll(/<button id="tab-([\w-]+)" [^>]*><img loading="lazy" src="\/assets\/about\/(\w+)-640\.webp"[^>]* alt=""><span data-i18n="\w+">/g)].map(match => match.slice(1)),
    [['software', 'progetti'], ['modding', 'modding'], ['research', 'ricerca'], ['teaching', 'lezioni']], 'Each tab is an islet');
  assert.match(source, /<div class="work-tabs" role="tablist"[^>]* hidden><svg class="tabs-way"[^>]* aria-hidden="true">[^]*?<span class="tabs-walker" aria-hidden="true">/, 'The path and the little man of the tabs');
  // 31/12/2026: every place opens with its title and what it is, before its counts.
  for (const [id, title, words] of [['software', 'softwareHeading', 'softwareIntro'], ['modding', 'moddingHeading', 'moddingIntro'], ['research', 'researchHeading', 'researchIntro'], ['teaching', 'lessonsTitle', 'lessonsText']]) {
    const intro = panel(source, id).match(/<\/h3><p class="category-intro"><strong class="intro-title">([^]*?)<\/strong> ([^]*?)<\/p>/);
    assert.ok(intro, id + ': the title opens the text');
    assert.deepEqual([text(intro[1]), text(intro[2])], [italianCopy[title], italianCopy[words]], id + ' title and text');
  }
  assert.match(panel(source, 'research'), /<h3 class="panel-heading" id="ricerca">/, '#ricerca is the Research tab');
  assert.match(panel(source, 'teaching'), /<h3 class="panel-heading" id="lezioni">/, '#lezioni is the Lessons tab');
  assert.match(source, /<footer class="site-footer wrap"><a class="footer-home" href="\/"><span><span class="footer-name">Maurizio Falconi<\/span> <span class="footer-handle">falker47<\/span><\/span><\/a>/, 'The signature links to the home, on one line');
  // The footer holds every place to find me, in monochrome: GitHub's mark,
  // line icons for the rest, each with its name in a label. On the home #contatti is the identity card of "Su di me".
  const footer = source.match(/<footer class="site-footer wrap">[^]*?<\/footer>/)[0];
  assert.deepEqual([...footer.matchAll(/<a href="([^"]+)"><svg class="(?:icon|brand brand-github)"[^>]*><use href="#(?:icon|brand)-([\w-]+)"\/><\/svg><span class="footer-label"[^>]*>([^<]+)<\/span><\/a>/g)].map(match => [match[1], match[2], decode(match[3])]), [
    [identity.links.linkedin, 'linkedin', 'LinkedIn'], [identity.links.github, 'github', 'GitHub'], ['mailto:' + identity.email, 'mail', 'Email'],
    ['/research/', 'ringmin', italianCopy.research], [identity.links.oeis, 'oeis', 'OEIS'], [identity.links.orcid, 'orcid', 'ORCID'],
    ['/#lezioni', 'lessons', italianCopy.teachingTitle], ['/uses/', 'file', italianCopy.navUses],
  ], 'Footer links');
  assert.ok(!footer.includes('id="contatti"') && source.includes('<nav class="contacts" id="contatti"'), '#contatti is the identity card');
  // The card's three links wear their platform marks: GitHub, LinkedIn and, for the address, Gmail.
  const card = source.match(/<nav class="contacts"[^]*?<\/nav>/)[0];
  assert.deepEqual(buttons(card.replace(/<a class="contact[^"]*" href="([^"]+)"/g, '<a href="$1"')).map(button => [button.href, button.brand, button.mark]),
    [[identity.links.github, 'github', 'github'], [identity.links.linkedin, 'linkedin', 'linkedin'], ['mailto:' + identity.email, 'gmail', 'gmail']], 'Card marks');
}

// Software: the three counts are the toggles; each group lists its projects in data order.
function checkSoftware(source) {
  const markup = panel(source, 'software');
  checkTiles(markup, 'Software', 3);
  // V5: the first category is "App", for both the web apps and the Android app.
  const expected = [['app', 'app'], ['game', 'giochi'], ['tool', 'strumenti']].map(([id, word]) => ({ id, word, items: visible.filter(item => item.category === id) }));
  assert.deepEqual(toggles(markup), expected.map((group, index) => ({ colour: group.id, id: group.id, pressed: String(index === 0), label: `${group.items.length} ${group.word}` })),
    'Software tiles: counts from data, App selected, no "All"');
  // On each category stands its object, cut out of the islets.
  assert.deepEqual(thingsIn(markup), expected.map(group => things[group.id]), 'Each category has its object');
  const listed = groups(markup);
  assert.deepEqual(listed.map(group => group.id), expected.map(group => group.id));
  for (const [index, group] of listed.entries()) {
    const rendered = cards(group.body);
    assert.equal(rendered.length, expected[index].items.length, group.id + ' cards');
    for (const [position, card] of rendered.entries()) {
      const project = expected[index].items[position];
      // V5: a project with its own page says so on the cover: the title link carries a "Scheda"
      // label (part of its name) and spreads over the cover, so the cover opens the page too.
      const chip = ' <span class="cover-chip" data-i18n="projectPage">' + italianCopy.projectPage + '</span>';
      const title = card.match(/<h4>([^]*?)<\/h4>/)[1];
      assert.equal(text(title.replace(chip, '')), project.title, project.id + ' title');
      assert.equal(title, project.page ? `<a href="${project.page}">${project.title}${chip}</a>` : project.title.replace(/'/g, '&#39;'), project.id + ' page label');
      const image = tags(card).find(node => node.name === 'img');
      assert.equal(image.attrs.src, project.cover.src, project.id + ' cover');
      assert.equal(text(card.match(/<span class="card-kind">([^]*?)<\/span>(?=<span class="card-stack">)/)[1]), project.kind.it, project.id + ' kind');
      assert.equal(text(card.match(/<span class="card-stack">([^]*?)<\/span>/)[1]), project.stack.join(' · '), project.id + ' stack');
      assert.equal(text(card.match(/<p class="card-summary">([^]*?)<\/p>/)[1]), project.summary.it, project.id + ' summary');
      // The title opens the project's own page when there is one; the buttons follow the data order.
      // A published app shows no tester link on its card (V4); the project page keeps it.
      const shown = project.links.filter(link => link.type !== 'test' || !project.links.some(other => other.type === 'store'));
      const links = [...(project.page ? [project.page] : []), ...shown.map(link => link.url)];
      assert.deepEqual(hrefs(card), links, project.id + ' links');
      const names = [...card.match(/<p class="card-links">([^]*?)<\/p>/)[1].matchAll(/<a [^>]*>([^]*?)<span class="sr-only">([^<]*)/g)].map(match => text(match[1]) || text(match[2]).split(' · ')[0]);
      assert.deepEqual(names, shown.map(link => link.type === 'repo' ? (link.label.it === 'Repo GitHub' ? 'GitHub' : link.label.it)
        : link.type === 'store' ? 'Play Store' : link.type === 'test' ? 'Prova l’app' : 'Apri'), project.id + ' link names');
      checkCard(card.match(/<p class="card-links">([^]*?)<\/p>/)[1], project.id);
    }
  }
  assert.ok(markup.includes('<span class="card-stack">Python · PySide6 · Qt Quick</span>'), 'Panacea is a PySide6 application');
}

// Modding: every published mod, with its downloads and endorsements.
function checkModding(source) {
  const markup = panel(source, 'modding');
  checkTiles(markup, 'Modding', 3);
  const expected = [['mod', 'mod'], ['translation', 'traduzioni']].map(([id, word]) => ({ id, word, items: nexus.mods.filter(mod => mod.kind === id) }));
  assert.deepEqual(toggles(markup), expected.map((group, index) => ({ colour: group.id, id: group.id, pressed: String(index === 0), label: `${group.items.length} ${group.word}` })),
    'Modding tiles: "10 mod · 17 traduzioni" from data');
  assert.deepEqual(thingsIn(markup), expected.map(group => things[group.id]), 'Each category has its object');
  // The unique downloads lead the row as a tile of their own, with the Nexus mark, linked to the profile.
  assert.match(markup, new RegExp('<div class="results-row picker-head"><a class="result nexus-total" href="' + featured.profile + '"><svg class="brand brand-nexusmods"[^>]*><use href="#brand-nexusmods"/></svg><span class="result-body"><strong class="result-value" data-i18n="moddingNumber">'), 'The Nexus total leads the row');
  // Read the rendered markup only; the bundled Nexus client mentions the same attributes.
  assert.equal([...markup.matchAll(/data-nexus-stat=/g)].length, 0, 'No publication count or snapshot date (V4)');
  const downloads = [...markup.matchAll(/<strong\b[^>]*data-i18n="moddingNumber"[^>]*>([^<]+)</g)];
  assert.equal(downloads.length, 1, 'One live download total');
  assert.equal(downloads[0][1], italian(snapshot.uniqueModDownloads));
  const covers = new Map(featured.items.map(item => [item.url, item]));
  const listed = groups(markup);
  assert.deepEqual(listed.map(group => group.id), expected.map(group => group.id));
  for (const [index, group] of listed.entries()) {
    const rendered = cards(group.body);
    assert.equal(rendered.length, expected[index].items.length, group.id + ' cards');
    for (const [position, card] of rendered.entries()) {
      const mod = expected[index].items[position];
      assert.equal(text(card.match(/<h4>([^]*?)<\/h4>/)[1]), mod.name, mod.modId + ' name');
      assert.equal(hrefs(card)[0], mod.url, mod.name + ' Nexus link');
      const numbers = tags(card).filter(node => 'data-i18n-number' in node.attrs).map(node => Number(node.attrs['data-i18n-number']));
      assert.deepEqual(numbers, [mod.downloads, mod.endorsements], mod.name + ' counts');
      const image = tags(card).find(node => node.name === 'img');
      // V4: translations show their Nexus picture with an "IT" badge, like the mods; a typographic
      // cover only stands in for a mod that has no picture at all.
      const expectedSrc = covers.get(mod.url)?.cover.src ?? mod.image?.src;
      if (expectedSrc) assert.equal(image.attrs.src, expectedSrc, mod.name + ' picture');
      else assert.equal(text(card.match(/<div class="card-cover mod-type">([^]*?)<\/div>/)[1]), (mod.kind === 'translation' ? 'IT ' : 'MOD ') + mod.game, mod.name + ' typographic cover');
      assert.equal(card.includes('<b class="cover-badge">IT</b>'), mod.kind === 'translation' && Boolean(expectedSrc), mod.name + ' IT badge');
      const repo = covers.get(mod.url)?.repo;
      assert.deepEqual(hrefs(card).slice(1), repo ? [repo] : [], mod.name + ' repository');
      checkCard(card.match(/<p class="card-links">([^]*?)<\/p>/)[1], mod.name);
    }
  }
}

function checkResearch(source) {
  const markup = panel(source, 'research');
  checkTiles(markup, 'Research', 2);
  // V5: the papers are project cards in a rail, like Software and Modding: the scene as the cover,
  // the title, the field and the arXiv number in the card's meta line, the result in three lines (its `…Card` text) as the summary. The published OEIS contributions follow as the same cards.
  assert.match(markup, /<div class="rail rail-papers">\s*<ul class="rail-track">\s*<li class="card paper-card">/, 'The papers sit in a rail');
  assert.ok(!/paper-cards|paper-highlight|card-label|<article/.test(markup), 'No separate paper layout');
  const papers = [...markup.matchAll(/<li class="card paper-card">([^]*?)<\/li>/g)].map(match => match[1]);
  const items = [...research.papers, ...research.sequences];
  assert.equal(papers.length, items.length);
  for (const [index, card] of papers.entries()) {
    const paper = items[index];
    const [kind, source] = paper.arxiv ? [paper.field.it, `arXiv ${paper.arxiv}`] : [italianCopy.oeisKind, paper.id];
    assert.match(card, /^<div class="card-cover"><img /, source + ' drawing as the cover');
    assert.equal(text(card.match(/<span class="card-kind">([^]*?)<\/span>(?=<span class="card-stack">)/)[1]), kind);
    assert.equal(text(card.match(/<span class="card-stack">([^]*?)<\/span><\/p>/)[1]), source);
    assert.equal(text(card.match(/<h4>([^]*?)<\/h4>/)[1]), paper.heading.it);
    assert.equal(text(card.match(/<p class="card-summary">([^]*?)<\/p>/)[1]), italianCopy[(paper.arxiv ? 'paper' : 'sequence') + paper.id + 'Card']);
    // The first key opens the result on /research/. The code of a paper that keeps its programs on arXiv is linked there only.
    assert.deepEqual(hrefs(card), ['/research/#' + (paper.arxiv ? 'paper-' : 'oeis-') + paper.id.toLowerCase(), paper.url, ...(paper.repository.startsWith('https://github.com/') ? [paper.repository] : [])]);
    checkCard(card.match(/<p class="card-links">([^]*?)<\/p>/)[1], source);
    const picture = tags(card).find(node => node.name === 'img').attrs;
    assert.deepEqual([picture.src, picture.loading, decode(picture.alt)], [sceneFile(paper.id), 'lazy', italianCopy[sceneKeys[paper.id]]], source + ' describes its scene');
  }
  // 31/12/2026: no line of other links under the cards. Power-Ringmin has no paper yet and Zenodo is in the Ringmin panels.
  assert.doesNotMatch(markup, /ringmin-squared|zenodo/, 'Only results with a page of their own');
  const tile = markup.match(/<a class="result" href="\/research\/">([^]*?)<\/a>/);
  assert.ok(tile, 'The paper count opens the research page');
  // V5: with the arXiv logomark, as the paper figure of "Su di me".
  assert.match(tile[1], /^<svg class="brand brand-arxivmark"/, 'The paper count shows the arXiv logomark');
  assert.equal(text(tile[1]).replace(/\s*→$/, ''), `${research.papers.length} articoli su arXiv`);
  // 29/12/2026: beside it the OEIS contributions, with their mark. While there is one, its key opens that result.
  const [first, ...others] = research.sequences;
  const contributions = markup.match(new RegExp('<a class="result" href="/research/' + (others.length ? '' : '#oeis-' + first.id.toLowerCase()) + '">(<svg class="brand brand-oeis"[^]*?)</a>'));
  assert.ok(contributions, 'The OEIS count opens its result');
  assert.equal(text(contributions[1]).replace(/\s*→$/, ''), `${research.sequences.length} ${others.length ? 'contributi' : 'contributo'} all’OEIS`);
  assert.ok(source.includes(`<span class="teaser-oeis"> · ${research.sequences.length} OEIS</span>`), 'The line of the closed section counts them too');
}

const monthYear = (date, lang) => new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + '-15'));

function checkLessons(source) {
  const markup = panel(source, 'teaching');
  // 29/12/2026: like the other places. The title and the text, the ratings of the portals as the counts, the way to the
  // lessons, then the students' reviews in a rail, each in its bubble with the mark of its portal, and a dot every four.
  checkTiles(markup, 'Lessons', 2);
  const ratings = [...markup.matchAll(/<a class="result" href="([^"]+)">([^]*?)<\/a>/g)];
  assert.deepEqual(ratings.map(match => decode(match[1])), tutoring.ratings.map(rating => rating.url));
  for (const [index, [, , key]] of ratings.entries()) {
    const rating = tutoring.ratings[index];
    assert.match(key, new RegExp('^<img class="platform-logo" src="/assets/images/' + rating.source.toLowerCase() + '\\.png" alt=""'), rating.source + ' logo');
    assert.ok(text(key).includes(formatScore(rating.score, 'it') + ' ' + italianCopy.ratingOutOf), rating.source + ' score');
    assert.equal(text(key.match(/<span class="result-label">([^]*?)<\/span><\/span>/)[1]), italianCopy[rating.ratings === 1 ? 'ratingOne' : 'ratingOther'].replace('{count}', rating.ratings).replace('{source}', rating.source), rating.source + ' ratings');
    assert.equal(key.match(/<use href="#icon-star"/g)?.length, rating.scale, rating.source + ' stars');
  }
  assert.match(markup, new RegExp('<a class="primary-cta" href="' + tutoring.portal + '"><span data-i18n="lessonsCta">Scopri le lezioni</span><svg class="icon"[^>]*><use href="#icon-arrow-right"/>'), 'CTA');
  const reviews = markup.match(/<div class="rail rail-praise">\s*<ul class="rail-track" tabindex="0" aria-label="([^"]+)" data-label="reviewsLabel">([^]*?)<\/ul>\s*<p class="rail-steps">[^]*?<\/p><p class="reviews-bar" aria-hidden="true">([^]*?)<\/p>/);
  assert.ok(reviews && decode(reviews[1]) === italianCopy.reviewsLabel, 'The reviews close the tab');
  assert.deepEqual([...reviews[2].matchAll(/<li><blockquote lang="it"><p>([^<]+)<\/p><\/blockquote><p class="review-by"><img src="\/assets\/images\/(\w+)\.png" alt="(\w+)"[^>]*><strong>([^<]+)<\/strong>(?: · <span data-text-key="\d+">([^<]+)<\/span>)?<\/p>/g)].map(([, quote, logo, source, name, when]) => [decode(quote), decode(name), when ?? null, logo, source]),
    tutoring.reviews.map(review => [review.text, review.name, review.date ? monthYear(review.date, 'it') : null, review.source.toLowerCase(), review.source]), 'One bubble per review');
  assert.equal(reviews[3], '<i class="on"></i>' + '<i></i>'.repeat(Math.ceil(tutoring.reviews.length / 4) - 1), 'One dot every four reviews');
  const order = ['intro-title', 'results-row picker-head rating-head', 'primary-cta', 'rail rail-praise'].map(name => markup.indexOf('class="' + name));
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'Text, ratings, action, reviews');
}

// "Su di me" (29/12/2026): who I am, then a journey over six islets, one for each chapter. The page holds every
// stop in reading order; the script lays them along the path, and without it they stay in a column.
const stops = [['studi', 'chapterStudies', 'aboutStudies'], ['percorso', 'chapterPath', 'aboutWork'], ['lavoro', 'chapterWork', 'aboutMethod'],
  ['progetti', 'chapterProjects', 'aboutApproach'], ['ricerca', 'research', 'aboutResearch'], ['lezioni', 'teachingTitle', 'aboutTeaching']];
function checkAbout(source) {
  const about = source.match(/<details class="about" id="chi-sono"[^]*?<\/details>/)[0];
  const rows = [...about.matchAll(/<article class="about-row"><figure class="islet islet-(\w+)"[^>]*data-feet="[\d. ]+"(?: data-set="[-\d. ]+")?>([^]*?)<\/figure><div class="about-text"><h3 data-i18n="(\w+)">([^<]*)<\/h3><p data-i18n="(\w+)">([^<]*)<\/p>([^]*?)<\/div><\/article>/g)]
    .map(([, islet, figure, titleKey, title, key, value, more]) => ({ islet, figure, titleKey, title: decode(title), key, value: decode(value), more }));
  assert.deepEqual(rows.map(row => [row.islet, row.titleKey, row.title, row.key, row.value]),
    stops.map(([islet, , key]) => [islet, key + 'Lead', italianCopy[key + 'Lead'], key, italianCopy[key]]), 'About rows in order');
  const [studies, path, work, projectsRow, researchRow, lessons] = rows;
  // Each islet is a decorative picture that waits for the section to open: `loading` comes before `src`.
  for (const [index, row] of rows.entries()) {
    assert.match(row.figure, new RegExp('^<span class="islet-float"><img loading="lazy" src="/assets/about/' + row.islet + '-640\\.webp" srcset="/assets/about/' + row.islet + '-640\\.webp 640w, /assets/about/' + row.islet + '\\.webp \\d+w"[^>]* alt="">'), row.islet + ' picture');
    assert.match(row.figure, new RegExp('<span class="islet-sign" aria-hidden="true"><small><span data-i18n="aboutNextStop">[^<]+</span></small><span data-i18n="' + stops[index][1] + '">[^<]+</span></span>$'), row.islet + ' sign');
  }
  // Who I am stays above the journey, and what only the script moves waits for it: the stones, the little man, the island.
  assert.match(about, /<div class="about-content"><div class="about-me"><img class="portrait"[^>]*>[^]*?<p class="person-intro" data-i18n="aboutIntro">[^]*?<nav class="contacts" id="contatti"/, 'The identity strip opens the section');
  assert.match(about, /<div class="trip-world" aria-hidden="true" hidden>/, 'The little man waits for the script');
  assert.match(about, /<a class="islet islet-home" href="#progetti"[^>]* tabindex="-1" aria-hidden="true" hidden><span class="islet-float"><img loading="lazy" src="\/assets\/about\/casa-vuota\.webp"/, 'The island of the home waits for the script, without the little man who walks to it');
  // The path: one named button for each stop, the first current, and the stop announced when it changes.
  const nav = about.match(/<div class="about-nav" role="group" aria-label="([^"]+)" data-label="aboutChapters" hidden>([^]*?)<\/div>/);
  assert.ok(nav && decode(nav[1]) === italianCopy.aboutChapters, 'The path is hidden until the script runs');
  assert.deepEqual([...nav[2].matchAll(/<button type="button" class="about-chapter"( aria-current="step")?><i><\/i><span data-i18n="(\w+)">([^<]+)<\/span><\/button>/g)].map(([, current, key, name]) => [Boolean(current), key, decode(name)]),
    stops.map(([, chapter], index) => [!index, chapter, italianCopy[chapter]]), 'One stop for each chapter');
  assert.equal(text(nav[2].match(/<p class="about-count sr-only" aria-live="polite">([^]*?)<\/p>/)[1]), '1 / 6', 'Stop counter');
  assert.ok(!/class="philosophy"|deck-default|studies-drawing/.test(about), 'The parts of the old section are gone');
  assert.ok(!about.includes('about-action') && !about.includes('research-links'), 'The profile links live in the footer');
  // The figures are counted from the data and open their section, each with the mark of the place.
  const figures = markup => [...markup.matchAll(/<a class="fact fact-([\w-]+)" href="([^"]+)"><span class="fact-glyph" aria-hidden="true">([^]*?)<\/span><strong class="fact-value"[^>]*>([^]*?)<\/strong><span class="fact-label">(<span[^>]*>[^<]*<\/span>)<\/span><\/a>/g)]
    .map(([, tone, href, glyph, number, name]) => [href, text(number), text(name), tone, /href="#(brand-[\w-]+)"/.exec(glyph)?.[1] ?? /^<img class="fact-thing" loading="lazy" src="\/assets\/about\/([\w-]+)\.webp"[^>]* alt="">$/.exec(glyph)?.[1] ?? null]);
  const rating = aggregateRating(tutoring.ratings);
  assert.ok(Number.isInteger(identity.githubRepositories.count) && identity.githubRepositories.count > 0, 'GitHub repository count');
  assert.deepEqual(figures(projectsRow.more), [
    [identity.links.github, italian(identity.githubRepositories.count), 'repository su GitHub', 'github', 'brand-github'],
    ['#panel-modding', italian(snapshot.uniqueModDownloads), 'download unici', 'modding', 'brand-nexusmods'],
  ], 'Facts from data');
  assert.deepEqual(figures(researchRow.more), [
    ['#ricerca', italian(research.papers.length), 'articoli su arXiv', 'research', 'brand-arxivmark'],
    ['/research/#oeis-' + research.sequences[0].id.toLowerCase(), italian(research.sequences.length), italianCopy.factSequence, 'oeis', 'brand-oeis'],
  ], 'Facts from data');
  // The score says it is out of five for screen readers (the stars are decorative).
  assert.deepEqual(figures(lessons.more), [['#panel-teaching', formatScore(rating.score, 'it') + ' ' + italianCopy.ratingOutOf,
    italianCopy[rating.count === 1 ? 'ratingReviewsOne' : 'ratingReviewsOther'].replace('{count}', rating.count), 'tutoring', 'zaino']], 'Facts from data');
  assert.deepEqual([studies, path, work].map(row => figures(row.more).length), [0, 0, 0], 'Facts from data');
  // The students' reviews that have a shorter excerpt for this strip, quoted in Italian: each signed with the student's name, month
  // and year in the reader's language, a dot for each and the portal.
  const excerpts = tutoring.reviews.filter(review => review.short);
  const strip = lessons.more.match(/^<div class="reviews" role="group" aria-label="([^"]+)" data-label="reviewsLabel"><div class="reviews-head">[^]*?<span class="reviews-stars" aria-hidden="true">((?:<svg class="icon"[^>]*><use href="#icon-star"\/><\/svg>){5})<\/span><\/div><ul class="reviews-track" tabindex="0">([^]*?)<\/ul><p class="reviews-foot"><span class="reviews-bar" aria-hidden="true">([^]*?)<\/span><img src="\/assets\/images\/letuelezioni\.png"[^>]*><span>([^<]+)<\/span><\/p><\/div>$/);
  assert.ok(strip && decode(strip[1]) === italianCopy.reviewsLabel && excerpts.every(review => review.source === strip[5]), 'The reviews follow the lessons');
  // The build moves the English month into the page catalogue (data-text-key).
  const english = JSON.parse(source.match(/<script type="application\/json" id="catalogue-en">([^]*?)<\/script>/)[1]);
  assert.deepEqual([...strip[3].matchAll(/<li class="review"><blockquote lang="it"><p>([^<]+)<\/p><\/blockquote><p class="review-by"><strong>([^<]+)<\/strong> · <span data-text-key="(\d+)">([^<]+)<\/span><\/p><\/li>/g)]
    .map(([, quote, name, key, when]) => [decode(quote), decode(name), decode(when), english[key] ?? english.text?.[key] ?? null]),
    excerpts.map(review => [review.short, review.name, monthYear(review.date, 'it'), monthYear(review.date, 'en')]), 'Reviews from data');
  assert.equal(strip[4], '<i class="on"></i>' + '<i></i>'.repeat(excerpts.length - 1), 'One dot per review');
  // The certificates stand in a ring on the stage of their islet, the first in front; beside the words, their
  // count and the button that enlarges the one in front.
  assert.match(path.figure, new RegExp('<div class="islet-float islet-on"><section class="credentials" id="certificazioni" aria-labelledby="credentials-title">[^]*?<ul class="deck-ring" style="--all:' + certificates.length + '"'), 'The certificates stand on their islet');
  assert.equal(text(path.more.match(/<p class="fact fact-path">([^]*?)<\/p>/)[1]), certificates.length + ' certificazioni', 'Certificate count');
  assert.equal(text(path.more.match(/<button type="button" class="fact fact-front">([^]*?)<\/button>/)[1]), `${italianCopy.deckEnlarge} : ${certificates[0].title} ${certificates[0].issuer} · ${certificates[0].year}`, 'The certificate in front');
  assert.deepEqual([...path.more.matchAll(/<img class="fact-thing" loading="lazy" src="\/assets\/about\/([\w-]+)\.webp"[^>]* alt="">/g)].map(match => match[1]), ['medaglia', 'telescopio'], 'The certificates wear their objects');
  const items = [...path.figure.matchAll(/<li style="--i:(\d+)"( data-front)?><button type="button" class="deck-card"/g)].map(([, place, front]) => [Number(place), Boolean(front)]);
  assert.deepEqual(items, certificates.map((_, index) => [index, !index]), 'One card per certificate');
  const deck = tags(about).filter(node => node.name === 'button' && node.attrs.class === 'deck-card');
  assert.equal(deck.length, certificates.length, 'One card per certificate');
  for (const [index, card] of deck.entries()) {
    const certificate = certificates[index];
    assert.equal(card.attrs['aria-label'], `${certificate.title}, ${certificate.issuer}, ${certificate.year}`);
    assert.equal(card.attrs['data-full'], certificate.full.src);
    assert.equal(card.attrs['data-viewer'], 'home-certificate');
    // Cards render up to 200 CSS px wide: 300w for most screens, 480w for dense ones.
    const image = tags(about).filter(node => node.name === 'img' && node.attrs.src === certificate.thumbnail.src);
    assert.equal(image.length, 1, certificate.id + ' thumbnail');
    assert.equal(image[0].attrs.srcset, certificate.thumbnail.variants.map(variant => variant.src + ' ' + variant.width + 'w').join(', '));
    assert.deepEqual(certificate.thumbnail.variants.map(variant => variant.width), [300, 480], certificate.id + ' widths');
    assert.equal(image[0].attrs.sizes, '200px');
  }
  assert.equal(tags(source).filter(node => node.name === 'dialog' && node.attrs.id === 'home-certificate').length, 1);
}

function checkLinks(source) {
  const links = hrefs(source);
  assert.deepEqual(links.filter(href => href.includes('/Nexus-portfolio/')), [], 'Home links reach the new pages');
  assert.ok(links.includes('/projects/social-viewer/'), 'Social Viewer opens its page');
  assert.ok(links.includes('/research/'), 'Research opens its page');
  for (const href of links.filter(href => /^\/(?!\/)/.test(href) && !href.startsWith('/assets/'))) {
    assert.ok(pages.has(new URL(href, 'https://x.invalid').pathname), 'Unknown internal page link ' + href);
  }
}

// The projects open in a new tab: every link that leaves the site and the project pages of the cards. The
// other checks read the page without those attributes.
function checkNewTabs(source) {
  for (const [tag, title] of source.matchAll(/(<h4>)?<a [^>]*>/g)) {
    const href = /\bhref="([^"]*)"/.exec(tag)[1];
    assert.equal(tag.includes(newTab), /^https?:/.test(href) || Boolean(title), href + ' new tab');
  }
}

export function validateHomeCatalogue(page) {
  const source = page.replaceAll(newTab, '');
  checkStructure(source);
  checkSoftware(source);
  checkModding(source);
  checkResearch(source);
  checkLessons(source);
  checkAbout(source);
  checkLinks(source);
  checkNewTabs(page);
}
