import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { cssUrls, origin, tags } from './qa/site.mjs';
import certifications from '../data/certifications.json' with { type: 'json' };
import nexusMods from '../data/nexus-mods.json' with { type: 'json' };

// The scheduled Nexus refresh publishes new mods on its own, and each card adds about 1,050 bytes
// (V5 measure: 27 cards, 943 to 1,554). So the home limits grow by 1,200 bytes for each mod beyond
// those 27, while hand-written code keeps its fixed margin (approved by Maurizio, 30/11/2026).
export const modAllowance = (count = nexusMods.mods.length) => 1_200 * Math.max(0, count - 27);

// V3: every project, mod and paper is rendered inside the home, so the home has its own code budget.
// V5: 252,000 (approved by Maurizio) after the "Su di me" carousel, its fifth slide, extra figures,
// reviews and three more certificates; then 260,000 (approved). HTML alone: 200,000 (approved).
export const limits = { pageBytes: 160_000, homePageBytes: 260_000 + modAllowance(),
  homeHtmlBytes: 200_000 + modAllowance(), homeBytes: 450_000, homeRequests: 15,
  // V4: after the load event the home prefetches the certificate thumbnails, one per certificate.
  deferredBytes: certifications.length * 20_000, deferredRequests: certifications.length };
export const snapshotUrl = 'https://raw.githubusercontent.com/falker47/falker47.github.io/main/data/nexus-downloads.json';

export function checkLoad({ bytes, requests }, label = '/') {
  assert.ok(bytes <= limits.homeBytes, label + ': ' + bytes + ' first-load bytes exceed ' + limits.homeBytes);
  assert.ok(requests <= limits.homeRequests, label + ': ' + requests + ' first-load requests exceed ' + limits.homeRequests);
}

export const isCertificateThumbnail = path => /^\/assets\/certifications\/[a-z0-9-]+-thumb(?:-300)?\.webp$/.test(path);

/** The idle prefetch after the load event: only certificate thumbnails, at most one per certificate. */
export function checkDeferred({ bytes, requests, urls }, label = '/') {
  const other = urls.filter(path => !isCertificateThumbnail(path));
  assert.deepEqual(other, [], label + ': unexpected requests after the load event');
  assert.ok(bytes <= limits.deferredBytes, label + ': ' + bytes + ' prefetched bytes exceed ' + limits.deferredBytes);
  assert.ok(requests <= limits.deferredRequests, label + ': ' + requests + ' prefetch requests exceed ' + limits.deferredRequests);
}

/** The home, in either language. */
export const isHome = route => route === '/' || route === '/en/';

export async function pageBudget(site, { route, source, elements }) {
  const page = new URL(route, origin);
  const code = new Set([page.href]);
  const styles = [];
  const first = new Set();
  const link = (value, base = page) => new URL(value, base).href;
  for (const { name, attrs, body } of elements) {
    if (name === 'style') styles.push({ css: body, base: page });
    if (name === 'script' && attrs.src) code.add(link(attrs.src));
    if (name !== 'link' || !attrs.href) continue;
    const href = link(attrs.href);
    if (attrs.rel === 'stylesheet' || (attrs.rel === 'preload' && attrs.as === 'style')) {
      if (!code.has(href)) styles.push({ css: await readFile(await site.resolveFile(new URL(href)), 'utf8'), base: href });
      code.add(href);
    } else if (attrs.rel === 'modulepreload' || (attrs.rel === 'preload' && attrs.as === 'script')) code.add(href);
    if (!href.startsWith('data:') && ['icon', 'preload', 'modulepreload'].includes(attrs.rel)) first.add(href);
  }
  for (const { css, base } of styles) {
    assert.doesNotMatch(css, /@import\s/i, route + ': list CSS imports in route.styles so the build can bundle them');
    for (const ref of cssUrls(css)) {
      const url = new URL(ref, base);
      if (url.protocol === 'data:') continue;
      assert.equal(url.origin, origin, route + ': external stylesheet resource ' + url.href);
      if (url.pathname.endsWith('.woff2')) first.add(url.href);
    }
  }
  async function size(urls) {
    let bytes = 0;
    for (const href of urls) {
      const file = await site.resolveFile(new URL(href === snapshotUrl ? '/data/nexus-downloads.json' : href, origin));
      bytes += (await stat(file)).size;
    }
    return bytes;
  }
  const bytes = await size(code);
  const limit = isHome(route) ? limits.homePageBytes : limits.pageBytes;
  assert.ok(bytes <= limit, route + ': ' + bytes + ' HTML+CSS+JS bytes exceed ' + limit);
  if (!isHome(route)) return { bytes, styles };
  for (const href of code) first.add(href);
  first.add(snapshotUrl);
  // Count all declared priorities plus images in the masthead and hero, including
  // lazy ones. The browser audit additionally counts speculative and dynamic requests.
  const hero = source.match(/<section\b[^>]*class="[^"]*\bhero\b[^"]*"[^>]*>[\s\S]*?<\/section>/i)?.[0] || '';
  const header = source.match(/<header\b[^>]*>[\s\S]*?<\/header>/i)?.[0] || '';
  const top = tags(header + hero);
  const images = [...top, ...elements];
  // Count one candidate per picture, the largest available resource by bytes.
  let candidates = [];
  for (const [index, { name, attrs }] of images.entries()) {
    if (name === 'img' && attrs.loading === 'lazy' && index >= top.length) { candidates = []; continue; }
    if (name === 'source' && attrs.srcset) candidates.push(...attrs.srcset.split(','));
    if (name !== 'img' || !attrs.src) continue;
    candidates.push(...(attrs.srcset || '').split(','), attrs.src);
    const urls = [...new Set(candidates.map(v => v.trim().split(/\s+/)[0]).filter(v => v && !v.startsWith('data:')).map(v => link(v)))];
    candidates = [];
    if (urls.length) {
      const sizes = await Promise.all(urls.map(url => size([url])));
      first.add(urls[sizes.indexOf(Math.max(...sizes))]);
    }
  }
  const load = { bytes: await size(first), requests: first.size };
  checkLoad(load, route);
  return { bytes, styles, load };
}
