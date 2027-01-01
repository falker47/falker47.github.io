import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import research from '../data/research.json' with { type: 'json' };
import projects from '../data/projects.json' with { type: 'json' };
import it from '../data/i18n/it.json' with { type: 'json' };
import en from '../data/i18n/en.json' with { type: 'json' };
import { address } from '../src/lib/language.mjs';
import { editions, origin, routes } from '../src/routes.mjs';
import { results } from '../src/pages/research.mjs';
import { footerLinks } from '../src/partials/footer.mjs';
import { tallDesktop } from '../src/partials/detail-page.mjs';
import { sceneFile, sceneSource } from '../src/partials/scenes.mjs';
import { decode, tags } from './qa/site.mjs';

const copy = { it, en };
function pageAt(path, lang = 'it') {
  const route = routes.find(item => item.path === path);
  assert.ok(route, path);
  const source = readFileSync(new URL('../_site' + address(path, lang) + 'index.html', import.meta.url), 'utf8');
  const elements = tags(source);
  const graph = JSON.parse(elements.find(el => el.attrs.type === 'application/ld+json').body)['@graph'];
  return { source, elements, graph };
}

test('detail pages publish a priority picture, a canonical author and working return links', () => {
  for (const path of ['/projects/prof-gecko/', '/projects/camaleonte/', '/uses/']) {
    const { source, elements, graph } = pageAt(path);
    const images = elements.filter(el => el.name === 'img' && el.attrs.fetchpriority === 'high');
    assert.equal(images.length, 1, path);
    assert.equal(images[0].attrs.loading, 'eager');
    assert.match(source, /<picture><source [^>]+srcset="[^"]+"[^>]*><img [^>]+fetchpriority="high">/);
    const person = graph.find(item => item['@type'] === 'Person');
    assert.equal(person['@id'], origin + '/#person');
    assert.deepEqual(person.jobTitle, ['AI Engineer', 'Ricercatore indipendente']);
    assert.equal(graph.find(item => item.url === origin + path).author['@id'], person['@id']);
    // "← I miei progetti" for project pages, "← Home" for the recommendations.
    const crumb = source.match(/<nav class="detail-crumbs"[^>]*><a href="([^"]+)">/);
    assert.equal(crumb?.[1], path === '/uses/' ? '/' : '/#progetti', path + ' breadcrumb');
    assert.match(source, /<article class="detail-top"[^>]* aria-labelledby="page-title">[^]*?<dl class="facts">/, path + ' page top');
    assert.ok(!/class="[^"]*\b(?:register-row|filter-chips|register-tabs|tavola|sheet-frame|spec)\b/.test(source), path + ' retired components');
    assert.deepEqual(elements.filter(el => el.name === 'a' && el.attrs.href?.startsWith('/#')).map(el => el.attrs.href).slice(0, 2),
      ['/#progetti', '/#chi-sono'], path + ' header links');
    assert.match(source, /<footer\b[\s\S]*?<a href="\/uses\/"/);
  }
});

test('the research articles and sequences preserve their identifiers, summaries and authorship', () => {
  const { elements, graph } = pageAt('/research/');
  const page = { it: pageAt('/research/').source, en: pageAt('/research/', 'en').source };
  // The texts of a result as each edition writes them, read by their key.
  const words = (lang, key) => decode(page[lang].match(new RegExp('data-i18n="' + key + '"[^>]*>([^<]*)<'))?.[1] ?? '');
  const articles = graph.filter(item => item['@type'] === 'ScholarlyArticle');
  const collection = graph.find(item => item['@type'] === 'CollectionPage');
  const code = graph.find(item => item['@type'] === 'SoftwareSourceCode');
  assert.deepEqual(collection.hasPart.map(item => item['@id']), [...articles, code].map(item => item['@id']));
  // The Ringmin code and its archived release, as the page links them.
  assert.equal(code.codeRepository, research.repositories.find(repo => repo.project === 'ringmin').url);
  assert.equal(code.identifier, research.zenodo.url);
  assert.equal(code.author['@id'], origin + '/#person');
  assert.deepEqual(articles.map(item => item.identifier), research.papers.map(paper => 'arXiv:' + paper.arxiv));
  assert.equal(articles[2].headline, 'Exact global bounds for minimum central circles with prescribed integer radii');
  for (const [index, article] of articles.entries()) {
    const paper = research.papers[index];
    assert.equal(article.url, paper.url);
    assert.equal(article.author['@id'], origin + '/#person');
    const key = 'researchPaper' + paper.id, home = 'paper' + paper.id;
    for (const lang of ['it', 'en']) {
      assert.equal(words(lang, key + 'Title'), paper.title);
      assert.equal(words(lang, key + 'Summary'), paper.summary[lang]);
      // The same three texts as the Research tab of the home.
      assert.equal(words(lang, home + 'Title'), paper.heading[lang]);
      assert.equal(words(lang, home + 'Highlight'), paper.highlight[lang]);
      assert.equal(words(lang, home + 'Line'), paper.line[lang]);
      assert.doesNotMatch(paper.summary[lang], /euristic|heuristic/i);
    }
  }
  for (const sequence of research.sequences) for (const lang of ['it', 'en']) {
    const key = 'researchSequence' + sequence.id, home = 'sequence' + sequence.id;
    assert.deepEqual([key + 'Title', key + 'Summary', home + 'Title', home + 'Highlight', home + 'Line'].map(name => words(lang, name)),
      [sequence.title, sequence.summary[lang], sequence.heading[lang], sequence.highlight[lang], sequence.line[lang]]);
  }
  const links = elements.filter(el => el.name === 'a').map(el => el.attrs.href);
  for (const item of [...research.papers, ...research.sequences]) for (const url of [item.url, item.repository]) assert.ok(links.includes(url), url);
});

test('the research page gives every result the same tile and a panel of its own', () => {
  const { source, elements, graph } = pageAt('/research/');
  assert.equal(graph.find(item => item.url === origin + '/research/').author['@id'], origin + '/#person');
  assert.equal(source.match(/<nav class="detail-crumbs"[^>]*><a href="([^"]+)">/)?.[1], '/#progetti');
  const items = [...research.papers, ...research.sequences];
  assert.deepEqual(results.map(item => item.id), items.map(item => item.id));
  // The tiles: a hidden picture, one link on the title, the same parts in the same order for each result
  // (the OEIS tile also has the encyclopedia's name written out).
  const tiles = [...source.matchAll(/<li class="result-tile">([^]*?)<\/li>/g)].map(match => match[1]);
  assert.equal(tiles.length, items.length);
  const shape = markup => tags(markup.replace(/<svg\b[^]*?<\/svg>/, '<svg></svg>')).map(node => node.name + '.' + (node.attrs.class ?? '')).filter(name => !['span.', 'span.oeis-name'].includes(name)).join(' ');
  for (const [index, tile] of tiles.entries()) {
    assert.match(tile, /^<div class="tile-scene" aria-hidden="true"><svg class="scene"/, items[index].id + ' picture');
    assert.deepEqual([...tile.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]), ['#' + results[index].anchor]);
    assert.equal(shape(tile), shape(tiles[0]), items[index].id + ' has the parts of the others');
  }
  // The files the home shows are these same scenes (scripts/tools/make-images.mjs writes them).
  const well = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8').match(/--well:\s*(#[\da-f]{6});/i)[1];
  for (const { id } of items) assert.equal(readFileSync(new URL('..' + sceneFile(id), import.meta.url), 'utf8'), sceneSource(id, well), id + ': run make-images.mjs again');
  assert.ok(!elements.some(el => el.name === 'img' && /ringmin/.test(el.attrs.src)), 'no result gives the page its cover');
  // The panels: named by their heading, with the way back to the tiles, the paper first among the keys, then its page and the code.
  const panels = [...source.matchAll(/<section class="result-panel" id="([\w-]+)" aria-labelledby="\1-title">([^]*?)<\/section>/g)];
  assert.deepEqual(panels.map(match => match[1]), ['paper-i3322', 'paper-nc', 'paper-i', 'paper-ii', 'oeis-a290667']);
  for (const [index, [, id, markup]] of panels.entries()) {
    const item = items[index], links = [...markup.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(links, ['#risultati', ...(item.arxiv ? ['https://arxiv.org/pdf/' + item.arxiv] : []), item.url, item.repository, ...(item.number ? [research.zenodo.url] : [])], id + ' links');
    assert.match(markup, item.arxiv ? /<div class="detail-links"[^>]*><a (?:(?!<\/a>).)*Leggi il PDF/ : /<div class="detail-links"[^>]*><a (?:(?!<\/a>).)*Apri la voce OEIS/, id + ': the paper is the first key');
    assert.ok(markup.includes('<p class="panel-source" lang="en"><span'), id + ': its title is text, not a link');
    assert.match(markup, /<figure class="panel-figure"><div class="panel-drawing"><(?:svg|div) [^>]*role="img"[^>]* aria-label="[^"]+"/, id + ' figure');
  }
  // Addresses of the earlier page still open a panel.
  for (const id of ['ringmin', 'riproducibilita']) assert.ok(panels.find(match => match[1] === 'paper-i')[2].includes(' id="' + id + '"'), '#' + id);
  const css = readFileSync(new URL('../src/styles/research.css', import.meta.url), 'utf8');
  assert.match(css, /\.result-panel \{ display: none;/);
  assert.match(css, /\.result-panel:is\(:target, :has\(:target\)\) \{ display: flex; \}/);
  assert.match(css, /main:has\(\.result-panel:target, \.result-panel :target\) :is\(\.result-tiles, [^)]*\) \{ display: none; \}/);
  // The picture of a shared link is wide, with its size and its words; a new picture takes a new name, or the networks keep the old one.
  const meta = name => elements.find(el => el.name === 'meta' && (el.attrs.property ?? el.attrs.name) === name)?.attrs.content;
  assert.equal(meta('og:image'), origin + '/assets/research/research-share-1200.png');
  assert.equal(meta('twitter:image'), meta('og:image'));
  assert.equal(meta('twitter:card'), 'summary_large_image');
  const png = readFileSync(new URL('../assets/research/research-share-1200.png', import.meta.url));
  assert.deepEqual([meta('og:image:width'), meta('og:image:height')], [png.readUInt32BE(16), png.readUInt32BE(20)].map(String));
  assert.equal(meta('og:image:alt'), it.researchShareAlt);
});

test('project covers and public app links match the source catalogue', () => {
  for (const id of ['prof-gecko', 'camaleonte']) {
    const project = projects.find(item => item.id === id);
    const { elements } = pageAt(project.page);
    const image = elements.find(el => el.attrs.fetchpriority === 'high');
    assert.equal(image.attrs.alt, project.cover.alt.it);
    assert.equal(pageAt(project.page, 'en').elements.find(el => el.attrs.fetchpriority === 'high').attrs.alt, project.cover.alt.en);
    const external = elements.filter(el => el.name === 'a').map(el => el.attrs.href);
    for (const link of project.links) assert.ok(external.includes(link.url), link.url);
    if (id === 'prof-gecko') assert.ok(!external.some(href => /github\.com\/[^/]+\/prof-gecko/i.test(href)));
  }
});

test('indexable subpages name the author in the document title, not in the heading', () => {
  for (const path of ['/research/', '/projects/prof-gecko/', '/projects/camaleonte/', '/uses/', '/projects/social-viewer/', '/projects/social-viewer/privacy/']) {
    for (const lang of ['it', 'en']) {
      const { source, elements } = pageAt(path, lang);
      const title = decode(source.match(/<title[^>]*>([^<]*)<\/title>/)[1]);
      assert.match(title, /^[^|—–]+ - Maurizio Falconi(?: \(falker47\))?$/, path + ' ' + lang + ' title');
      assert.equal(title, copy[lang]['title.' + path], path + ' ' + lang + ' title');
      assert.equal(elements.find(el => el.attrs.property === 'og:title').attrs.content, title, path + ' og:title');
      assert.doesNotMatch(source.match(/<h1\b[^>]*>([^]*?)<\/h1>/)[1], /Maurizio Falconi/, path + ' heading');
    }
  }
});

test('every page describes the same person, the researcher beside the engineer', () => {
  for (const lang of ['it', 'en']) for (const route of routes.filter(item => item.graph)) {
    const { graph } = pageAt(route.path, lang);
    const people = graph.filter(item => item['@type'] === 'Person');
    assert.equal(people.length, 1, route.path);
    const [person] = people;
    assert.deepEqual([person['@id'], person.url], [origin + '/#person', origin + '/'], route.path + ': one person for every page and language');
    assert.deepEqual(person.jobTitle, ['AI Engineer', copy[lang].researcherRole]);
    for (const subject of ['Mathematics', 'Physics']) assert.ok(person.knowsAbout.includes(subject), route.path + ': ' + subject);
    for (const profile of ['orcid.org', 'scholar.google.com', 'oeis.org', 'github.com']) assert.ok(person.sameAs.some(url => url.includes(profile)), route.path + ': ' + profile);
    assert.equal(person.subjectOf.url, origin + address('/research/', lang), route.path + ': the research page');
    const page = graph.find(item => /Page$/.test(item['@type']) && item.url === origin + address(route.path, lang));
    assert.equal(page.inLanguage, lang, route.path + ': language of the page');
  }
});

test('app pages describe their application for the same author', () => {
  const author = origin + '/#person';
  const camaleonte = projects.find(item => item.id === 'camaleonte');
  const game = pageAt('/projects/camaleonte/').graph;
  const app = game.find(item => item['@type'] === 'SoftwareApplication');
  assert.equal(game.find(item => item['@type'] === 'WebPage').mainEntity['@id'], app['@id']);
  assert.equal(app.applicationCategory, 'GameApplication');
  assert.equal(app.url, camaleonte.links.find(link => link.type === 'demo').url);
  assert.deepEqual(app.sameAs, [camaleonte.links.find(link => link.type === 'store').url]);
  assert.equal(app.author['@id'], author);

  const viewer = projects.find(item => item.id === 'social-viewer');
  const product = pageAt('/projects/social-viewer/').graph;
  const mobile = product.find(item => item['@type'] === 'MobileApplication');
  assert.equal(product.find(item => item['@type'] === 'Person')['@id'], author);
  assert.equal(product.find(item => item['@type'] === 'WebPage').mainEntity['@id'], mobile['@id']);
  assert.equal(mobile.operatingSystem, 'Android');
  assert.equal(mobile.applicationCategory, 'UtilitiesApplication');
  assert.equal(mobile.url, viewer.links.find(link => link.type === 'store').url);
  assert.equal(mobile.author['@id'], author);
  const policy = pageAt('/projects/social-viewer/privacy/').graph;
  assert.equal(policy.find(item => item['@type'] === 'WebPage').author['@id'], author);
});

test('the pictures and the sheet switch to the tall desktop layout together', () => {
  assert.ok(readFileSync(new URL('../src/styles/detail.css', import.meta.url), 'utf8').includes('@media ' + tallDesktop + ' {'));
});

test('recommendations preserve the approved affiliate URLs and both original disclosures', () => {
  const { source, elements } = pageAt('/uses/');
  const links = elements.filter(el => el.name === 'a' && el.attrs.href.startsWith('https://link.amazon/'));
  assert.deepEqual(links.map(el => el.attrs.href.split('/').at(-1)), ['B01Um942w','B0cuqIZyw','B04ikrTOS','B0h5EUEl1']);
  for (const { attrs } of links) assert.equal(attrs.rel, 'sponsored noopener');
  assert.ok(source.includes('>In qualità di Affiliato Amazon io ricevo un guadagno dagli acquisti idonei.<'));
  assert.ok(pageAt('/uses/', 'en').source.includes('>As an Amazon Associate I earn from qualifying purchases.<'));
});

test('every page links its signature to the home and lists "Cosa uso" last in the header', () => {
  for (const route of routes) for (const lang of editions(route)) {
    const at = path => address(path, lang);
    const file = at(route.path.endsWith('/') ? route.path + 'index.html' : route.path);
    const source = readFileSync(new URL('../_site' + file, import.meta.url), 'utf8');
    const nav = source.match(/<nav class="site-nav"[^]*?<\/nav>/)?.[0];
    assert.ok(nav, route.path + ': header navigation');
    const links = tags(nav).filter(node => node.name === 'a');
    assert.equal(links.at(-1).attrs.href, at('/uses/'), route.path + ': "Cosa uso" comes last');
    assert.ok(nav.includes('<span data-i18n="navUses">' + copy[lang ?? 'it'].navUses + '</span></a>'), route.path);
    assert.deepEqual(links.filter(node => node.attrs['aria-current'] === 'page').map(node => node.attrs.href), ['/research/', '/uses/'].includes(route.path) ? [at(route.path)] : [], route.path + ': current item');
    // The Social Viewer privacy text keeps its own policy footer; the site footer follows it. One
    // footer on every page: the signature, then the same links, "Cosa uso" last.
    const footer = source.match(/<footer class="site-footer(?: wrap)?"[^]*?<\/footer>/)?.[0];
    assert.ok(footer && footer.includes('<a class="footer-home" href="' + at('/') + '">'), route.path + ': the signature links to the home');
    assert.deepEqual(tags(footer).filter(node => node.name === 'a').map(node => node.attrs.href).slice(1), footerLinks.map(([, href]) => href.startsWith('/') ? at(href) : href), route.path + ': footer links');
  }
});
