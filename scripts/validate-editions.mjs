import assert from 'node:assert/strict';
import { join } from 'node:path';
import { address, languages } from '../src/lib/language.mjs';
import { localizedPaths, routes } from '../src/routes.mjs';
import { decode, origin } from './qa/site.mjs';

const localized = localizedPaths(routes);

/** The path and the language of an edition ("/en/uses/" → "/uses/", en), or nothing for a page that speaks both. */
export function editionOf(route) {
  const english = route.startsWith('/en/');
  const path = english ? route.slice(3) : route;
  return localized.has(path) ? { path, lang: english ? 'en' : 'it' } : undefined;
}

/**
 * An edition is complete as it is served: each translated text, label and description in its language, the two
 * editions naming each other, their links in the same language, and nothing left of the other one to swap in.
 */
export async function validateEdition(site, { source, elements, route }, dictionaries) {
  const edition = editionOf(route);
  if (!edition) { assert.ok(!route.startsWith('/en/'), route + ': an English page without an Italian one'); return; }
  const { path, lang } = edition, copy = dictionaries[lang];
  const root = elements.find(e => e.name === 'html').attrs;
  assert.deepEqual([root.lang, root['data-lang']], [lang, lang], route + ': language');
  assert.ok(!/id="(?:page-i18n|catalogue-en)"|\sdata-(?:text|alt)-(?:it|en)=/.test(source), route + ': the other language stays in its own page');
  let texts = 0;
  for (const [, key, text] of source.matchAll(/<[a-z][^<>]*\sdata-i18n="([^"]+)"[^<>]*>([^<]*)</g)) {
    texts++;
    // The build writes the counts of the data into the texts that have one.
    assert.equal(decode(text).replace(copy[key].includes('{count}') ? /\d[\d.,]*/ : /$^/, '{count}'), copy[key], route + ': ' + key);
  }
  assert.equal(texts, elements.filter(e => 'data-i18n' in e.attrs).length, route + ': every translated text is read');
  for (const { attrs } of elements) {
    if ('data-label' in attrs) assert.equal(attrs['aria-label'], copy[attrs['data-label']], route + ': label ' + attrs['data-label']);
    if ('data-meta-i18n' in attrs) assert.equal(attrs.content, copy[attrs['data-meta-i18n']], route + ': meta ' + attrs['data-meta-i18n']);
  }
  const alternates = elements.filter(e => e.name === 'link' && e.attrs.rel === 'alternate' && e.attrs.hreflang).map(e => [e.attrs.hreflang, e.attrs.href]);
  assert.deepEqual(alternates, [...languages.map(language => [language, origin + address(path, language)]), ['x-default', origin + address(path, 'en')]], route + ': alternate editions');
  assert.equal(elements.find(e => e.attrs.property === 'og:url').attrs.content, origin + route, route + ': shared address');
  const flags = elements.filter(e => e.name === 'a' && e.attrs.hreflang && e.attrs['aria-label'] && !e.attrs.href.includes('#'));
  assert.deepEqual(flags.map(e => [e.attrs.href, e.attrs.hreflang, 'aria-current' in e.attrs]), languages.map(language => [address(path, language), language, language === lang]), route + ': flags');
  for (const { attrs } of elements.filter(e => e.name === 'a' && e.attrs.href?.startsWith('/') && !e.attrs.hreflang)) {
    const target = editionOf(new URL(attrs.href, origin).pathname);
    if (target) assert.equal(target.lang, lang, route + ': ' + attrs.href + ' changes language');
  }
  // The Italian page offers the English one to a browser in another language.
  const offer = elements.filter(e => e.attrs.class?.startsWith('english-offer'));
  assert.equal(offer.length, lang === 'it' ? 1 : 0, route + ': offer of the English edition');
  // Same page, other words: the same elements in the same order, with their ids, classes and pictures.
  const offered = nodes => { const at = nodes.findIndex(e => e.attrs.class?.startsWith('english-offer')); return at < 0 ? nodes : nodes.toSpliced(at, 3); };
  const shape = nodes => offered(nodes).filter(e => e.name !== 'script').map(({ name, attrs }) => [name, attrs.id, attrs.class, attrs.src].join(' '));
  const other = await site.document(join(site.root, address(path, lang === 'it' ? 'en' : 'it'), 'index.html'));
  assert.deepEqual(shape(elements), shape(other.elements), route + ': the two editions have the same parts');
  return edition;
}
