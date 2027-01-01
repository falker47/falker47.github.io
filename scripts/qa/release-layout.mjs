import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { auditRoutes } from './audit-routes.mjs';
import { homeStates, options, qaRequire, resultStates, viewports, visit, visitReviewState, withBrowser } from './browser.mjs';
import { address } from '../../src/lib/language.mjs';
import { isolateNetwork } from './network.mjs';
import { localPath, siteRoot } from './serve.mjs';

const { out, langs } = await options();
const { routes } = await auditRoutes();
const sections = [...homeStates, ...resultStates];
const held = new Set(routes.filter(route => route.stub).map(route => route.path));
const sharp = qaRequire('sharp');
const assets = new Map();
const rows = [];

async function verify(page, path, lang, width) {
  const images = page.locator('img[src]:visible');
  await images.evaluateAll(async nodes => {
    for (const node of nodes) {
      node.closest('picture')?.querySelector('[data-preview]')?.remove();
      node.loading = 'eager';
    }
    await Promise.all(nodes.map(node => node.decode()));
  });
  const row = await page.evaluate(() => {
    const visible = node => node.getClientRects().length > 0 && getComputedStyle(node).visibility === 'visible';
    const smallest = selector => Math.min(Infinity, ...[...document.querySelectorAll(selector)].filter(visible)
      .map(node => parseFloat(getComputedStyle(node).fontSize) * node.ownerSVGElement.getBoundingClientRect().width / node.ownerSVGElement.viewBox.baseVal.width));
    const text = document.body.innerText;
    const headlines = [...document.querySelectorAll('h1,h2,h3,h4')].filter(node => visible(node) && !node.closest('.hero'));
    return {
      overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      largestHeadingOutsideHero: Math.max(0, ...headlines.map(node => parseFloat(getComputedStyle(node).fontSize))),
      // Heading scale: page titles up to 40 px, every other heading up to 32 px but the title of the open stop of
      // "Su di me", alone on its screen, up to 42 px (approved on 29/12/2026).
      headingLimits: headlines.map(node => {
        const size = parseFloat(getComputedStyle(node).fontSize);
        const limit = node.matches('h1') ? 40 : node.matches('.about-enhanced .about-text h3') ? 42 : 32;
        return { text: node.textContent.trim().slice(0, 40), size, limit };
      }).filter(heading => heading.size > heading.limit),
      // Every visible card: its text stays inside it and its links are 44 px targets.
      cards: [...document.querySelectorAll('.card')].filter(visible).map(card => {
        const bounds = card.getBoundingClientRect();
        const links = [...card.querySelectorAll('a')].map(link => link.getBoundingClientRect().height);
        return { title: card.querySelector('h4')?.textContent.trim().slice(0, 30) ?? card.className, width: Math.round(bounds.width),
          spill: card.scrollWidth > card.clientWidth + 1, smallestLink: links.length ? Math.min(...links) : null };
      }),
      // SVG text as rendered: the Ringmin charts at least 11 px.
      smallestChartText: smallest('.rm-chart text'),
      primaryActions: [...document.querySelectorAll('.primary-cta')].filter(visible).length,
      obsoleteWording: /Nexus Portfolio|Data Engineer(?:\s|$)|AI & Automation Engineer/i.test(text),
      images: [...document.images].filter(node => node.currentSrc && visible(node)).map(node => {
        const bounds = node.getBoundingClientRect(), css = getComputedStyle(node);
        const edges = side => parseFloat(css['border' + side + 'Width']) + parseFloat(css['padding' + side]);
        return { src: new URL(node.currentSrc).pathname, width: bounds.width - edges('Left') - edges('Right'),
          height: bounds.height - edges('Top') - edges('Bottom'), fit: css.objectFit };
      }),
    };
  });
  for (const image of row.images) {
    if (!assets.has(image.src)) assets.set(image.src, await sharp(localPath(siteRoot, image.src)).metadata());
    const native = assets.get(image.src);
    image.native = [native.width, native.height];
    const ratio = [image.width / native.width, image.height / native.height];
    image.scale = (image.fit === 'contain' || image.fit === 'scale-down' ? Math.min : Math.max)(...ratio);
  }
  const result = { path, lang, width, ...row };
  rows.push(result);
  assert.equal(row.overflow, 0, path + ' overflow');
  assert.deepEqual(row.headingLimits, [], path + ' heading size');
  for (const card of row.cards) {
    assert.ok(!card.spill, path + ' ' + card.title + ' overflows its card');
    assert.ok(card.smallestLink === null || card.smallestLink >= 44, path + ' ' + card.title + ' link height');
  }
  assert.ok(row.smallestChartText >= 11, path + ' drawing labels render at ' + row.smallestChartText + 'px');
  assert.ok(row.primaryActions <= 1, path + ' primary buttons');
  assert.equal(row.obsoleteWording, false, path + ' outdated copy');
  // Enlarging would blur a picture made of pixels; a vector one stays sharp at any size.
  for (const image of row.images.filter(image => !image.src.endsWith('.svg'))) assert.ok(image.scale <= 1.001, path + ' enlarged ' + JSON.stringify(image));
  if (path === '/' || path.startsWith('/#')) {
    assert.deepEqual(await page.locator('.site-nav a').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['#progetti', address('/research/', lang), '#chi-sono', address('/uses/', lang)]);
    assert.equal(await page.locator('a[href="/projects/"]').count(), 0, 'The old projects page is not linked');
  } else if (!held.has(path)) {
    assert.equal(await page.locator('.site-footer a[href="' + address('/uses/', lang) + '"]').count(), 1);
  }
  const back = page.locator('.detail-crumbs a:visible').first();
  if (await back.count()) {
    const target = await back.getAttribute('href');
    const expected = new URL(target, page.url()).pathname;
    await back.click();
    await page.waitForURL(url => url.pathname === expected);
    result.crumb = target;
  }
}

await withBrowser(async (browser, origin) => {
  for (const { path, stub } of [...routes, ...sections.map(path => ({ path }))]) {
    for (const lang of langs) for (const viewport of viewports) {
      const page = await browser.newPage({ viewport, locale: lang, reducedMotion: 'reduce', deviceScaleFactor: 1, serviceWorkers: 'block' });
      try {
        const network = await isolateNetwork(page.context(), origin);
        await visitReviewState(page, origin, path, lang, Boolean(stub));
        const start = rows.length;
        try { await verify(page, path, lang, viewport.width); }
        catch (error) {
          if (rows.length === start) rows.push({ path, lang, width: viewport.width });
          rows.at(-1).error = error.message;
        }
        network();
      } finally { await page.close(); }
    }
  }
  // First screen (no needless vertical scrolling, 08/12): with its sections and rows closed, every page
  // shows everything from the header to the footer without scrolling, and no control waits below the
  // screen's edge, on an iPhone under Safari's bars (390×664), a tablet (768×1024) and two desktops.
  // On the home that is the motto, the island with its four places, the two section rows and the
  // footer's row. The tester page counts each of its two paths, open, as a screen of its own.
  const screens = [{ width: 390, height: 664 }, { width: 768, height: 1024 }, { width: 1280, height: 720 }, viewports[0]];
  // Long by nature, so they may scroll, with their first actions in view: the Social Viewer privacy
  // policy (the full text of both editions, its sections already folded; the editions' switch on top)
  // and, on a phone, the four recommendations one under the other (the first with its Amazon link).
  const longByNature = new Map([
    ['/projects/social-viewer/privacy/', { when: () => true, inView: '.policy-editions a' }],
    ['/uses/', { when: viewport => viewport.width < 600, inView: '.detail-pick a' }],
    // An open result fills a phone down to its keys, all of them in view, the footer under them.
    ...resultStates.map(path => [path, { when: viewport => viewport.width < 600, inView: '.panel-close, .panel-nav button, .result-panel .detail-links a', all: true }]),
  ]);
  const tester = '/projects/social-viewer/test/';
  const firstScreens = [...routes.filter(route => !route.stub && route.path !== '/styleguide/').map(route => route.path),
    tester + '#returning', tester + '#first-time'];
  for (const path of firstScreens) for (const lang of langs) for (const viewport of screens) {
    const page = await browser.newPage({ viewport, locale: lang, reducedMotion: 'reduce', deviceScaleFactor: 1, serviceWorkers: 'block' });
    try {
      const network = await isolateNetwork(page.context(), origin);
      await visit(page, origin, path, lang);
      // The results of the research open in the page itself.
      for (const state of path === '/research/' ? [path, ...resultStates] : [path]) {
        if (state !== path) await page.evaluate(hash => { location.hash = hash; }, new URL(state, origin).hash);
        const long = longByNature.get(state);
        const measured = await page.evaluate(({ inView, all }) => {
          const shown = node => node.checkVisibility({ visibilityProperty: true });
          const below = [...document.querySelectorAll('a[href], button, summary, input, select, textarea')]
            .filter(node => shown(node) && node.getBoundingClientRect().bottom > innerHeight + .5)
            .map(node => (node.textContent.trim() || node.getAttribute('aria-label') || node.tagName).replace(/\s+/g, ' ').slice(0, 30));
          const figure = document.querySelector('.result-panel:is(:target, :has(:target)) .panel-drawing > *')?.getBoundingClientRect();
          const actions = inView ? [...document.querySelectorAll(inView)].filter(shown).slice(0, all ? undefined : 1) : [];
          return {
            overflow: Math.max(0, document.documentElement.scrollHeight - innerHeight),
            footerBottom: Math.round(document.querySelector('.site-footer').getBoundingClientRect().bottom),
            below, figure: figure && [Math.round(figure.width), Math.round(figure.height)], actionsBottom: actions.length ? Math.round(Math.max(...actions.map(node => node.getBoundingClientRect().bottom))) : null,
          };
        }, { inView: long?.inView, all: long?.all });
        const row = { path: state + ' first screen', lang, width: viewport.width, height: viewport.height, ...measured };
        if (long?.when(viewport)) {
          row.longByNature = true;
          if (measured.actionsBottom === null || measured.actionsBottom > viewport.height) row.error = 'Its first actions (' + long.inView + ') are below the first screen';
        } else if (measured.overflow || measured.below.length) {
          row.error = 'Scrolls ' + measured.overflow + ' px past the first screen; below its edge: ' + (measured.below.join(', ') || 'no control');
        }
        if (measured.figure && (measured.figure[0] < 200 || measured.figure[1] < 100)) row.error = 'Its figure is drawn at ' + measured.figure.join('×') + ' px';
        rows.push(row);
      }
      network();
    } finally { await page.close(); }
  }
}, { holdRedirects: held, auditScripts: true });
await writeFile(join(out, 'layout.json'), JSON.stringify(rows, null, 2) + '\n');
for (const row of rows.filter(row => row.error)) console.error(row.path, row.lang, row.width, row.error);
const errors = rows.filter(row => row.error).length;
console.log(rows.length + ' page and panel layouts, ' + assets.size + ' distinct image files, ' + errors + ' failures.');
if (errors) process.exitCode = 1;
