import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { auditRoutes } from './audit-routes.mjs';
import { homeStates, options, qaRequire, viewports, visit, visitReviewState, withBrowser } from './browser.mjs';
import { isolateNetwork } from './network.mjs';
import { localPath, siteRoot } from './serve.mjs';

const { out, langs } = await options();
const { routes } = await auditRoutes();
const sections = homeStates;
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
    const headlines = [...document.querySelectorAll('h1,h2,h3,h4')].filter(visible);
    return {
      overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      largestHeading: Math.max(0, ...headlines.map(node => parseFloat(getComputedStyle(node).fontSize))),
      // Heading scale: page titles (the name in the hero too) up to 40 px, every other heading up to 32 px.
      headingLimits: headlines.map(node => {
        const size = parseFloat(getComputedStyle(node).fontSize);
        const limit = node.matches('h1') ? 40 : 32;
        return { text: node.textContent.trim().slice(0, 40), size, limit };
      }).filter(heading => heading.size > heading.limit),
      // Every visible card: its text stays inside it and its links are 44 px targets.
      cards: [...document.querySelectorAll('.card')].filter(visible).map(card => {
        const bounds = card.getBoundingClientRect();
        const links = [...card.querySelectorAll('a')].map(link => link.getBoundingClientRect().height);
        return { title: card.querySelector('h4')?.textContent.trim().slice(0, 30) ?? card.className, width: Math.round(bounds.width),
          spill: card.scrollWidth > card.clientWidth + 1, smallestLink: links.length ? Math.min(...links) : null };
      }),
      // SVG text as rendered: the Ringmin charts at least 11 px; the "Su di me" drawings (code included)
      // 11 px from 600 px, 9 px on a phone, where both panels share the row.
      smallestChartText: smallest('.rm-chart text'),
      smallestDrawingText: smallest('.studies-drawing text'),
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
  assert.ok(row.smallestDrawingText >= (width < 600 ? 9 : 11), path + ' "Su di me" drawing text renders at ' + row.smallestDrawingText + 'px');
  assert.ok(row.primaryActions <= 1, path + ' primary buttons');
  assert.equal(row.obsoleteWording, false, path + ' outdated copy');
  for (const image of row.images) assert.ok(image.scale <= 1.001, path + ' enlarged ' + JSON.stringify(image));
  if (path === '/' || path.startsWith('/#')) {
    assert.equal(await page.locator('a[href="/projects/"]').count(), 0, 'The old projects page is not linked');
  } else if (!held.has(path)) {
    assert.equal(await page.locator('.site-footer a[href="/uses/"]').count(), 1);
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

// The closed home, read in the page: the first screen is one composition, from the header to the footer.
function readHome() {
  const box = node => node.getBoundingClientRect(), shown = node => box(node).width > 0;
  const name = node => node.textContent.trim().replace(/\s+/g, ' ').slice(0, 40);
  const problems = [];
  // One pair of side margins: header, hero, rows and footer hold their content between the same edges,
  // and so do the hero's two columns (the doors end with their arrows).
  const inner = selector => {
    const node = document.querySelector(selector), css = getComputedStyle(node), { left, right } = box(node);
    return { left: left + parseFloat(css.paddingLeft), right: right - parseFloat(css.paddingRight) };
  };
  const margins = Object.fromEntries(['.header-bar', '.hero-band > .wrap', '.home-sections', '.site-footer'].map(selector => [selector, inner(selector)]));
  margins.hero = { left: box(document.querySelector('.hero-who')).left, right: Math.max(...[...document.querySelectorAll('.door > .icon')].map(node => box(node).right)) };
  const { left, right } = margins['.header-bar'];
  for (const [selector, edges] of Object.entries(margins)) {
    if (Math.abs(edges.left - left) > .5 || Math.abs(edges.right - right) > .5) problems.push(selector + ' runs from ' + edges.left + ' to ' + edges.right + ' px, the header from ' + left + ' to ' + right);
  }
  // Header, hero, rows and footer follow one another: only the hero takes the free height.
  const blocks = ['.site-header', '.hero-band', '.home-sections', '.site-footer'].map(selector => [selector, box(document.querySelector(selector))]);
  blocks.slice(1).forEach(([selector, { top }], i) => {
    if (Math.abs(top - blocks[i][1].bottom) > 1) problems.push(selector + ' starts ' + Math.round(top - blocks[i][1].bottom) + ' px after ' + blocks[i][0]);
  });
  // Every target in sight is 44 px in both directions; every text of the hero and the footer is whole
  // and at least 12 px (the doors' small print).
  for (const node of [...document.querySelectorAll('.site-header a, button, .hero-band a, summary, .site-footer a')].filter(shown)) {
    if (box(node).width < 43.9 || box(node).height < 43.9) problems.push('"' + name(node) + '" is a target of ' + box(node).width + ' × ' + box(node).height + ' px');
  }
  const texts = '.hero-who h1, .hero-role, .hero-intro, .contact span, .hero-motto, .door-number, .door-number small, .door-title, .door-meta > span, .footer-label, .footer-name';
  for (const node of [...document.querySelectorAll(texts)].filter(shown)) {
    if (box(node).left < 0 || box(node).right > innerWidth || node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).display !== 'inline') problems.push('"' + name(node) + '" is cut');
    if (parseFloat(getComputedStyle(node).fontSize) < 12) problems.push('"' + name(node) + '" is under 12 px');
  }
  // Number, title and arrow of a door never touch. A drawing stands left of them inside its door: it has
  // no words (they would not read at this size) and shows only where it is at least 86 × 56 px.
  const drawings = [];
  for (const door of document.querySelectorAll('.door')) {
    const [number, title, arrow, art] = ['.door-number', '.door-title', '.icon', '.door-art'].map(selector => door.querySelector(selector));
    if (box(number).right > box(title).left || box(title).right > box(arrow).left) problems.push('"' + name(door) + '" overlaps');
    if (art.querySelector('text')) problems.push('"' + name(door) + '" has words in its drawing');
    if (!shown(art)) continue;
    drawings.push(Math.round(box(art).width) + ' × ' + Math.round(box(art).height));
    if (box(art).width < 86 || box(art).height < 56) problems.push('"' + name(door) + '" has a drawing of ' + drawings.at(-1) + ' px');
    if (box(art).right > box(number).left + .5 || box(art).top < box(door).top || box(art).bottom > box(door).bottom) problems.push('"' + name(door) + '" is under its drawing');
  }
  if (drawings.length && drawings.length < 4) problems.push('Only ' + drawings.length + ' doors show a drawing');
  // The four titles line up, except on a phone with drawings, where each follows its own number.
  const columns = new Set([...document.querySelectorAll('.door-title')].map(node => Math.round(box(node).left)));
  if (columns.size > 1 && !(innerWidth < 600 && drawings.length)) problems.push('The titles of the doors start at ' + [...columns].join(', ') + ' px');
  const lines = new Set([...document.querySelectorAll('.site-footer nav a')].map(node => Math.round(box(node).top)));
  if (lines.size > 1) problems.push('The footer links take ' + lines.size + ' rows');
  // The footer ends with the screen, and so does the focus ring of its links.
  for (const link of [...document.querySelectorAll('.site-footer a')].filter(shown)) {
    link.focus({ focusVisible: true });
    const css = getComputedStyle(link), ring = box(link).bottom + parseFloat(css.outlineOffset) + parseFloat(css.outlineWidth);
    if (ring > innerHeight + .5) problems.push('The focus ring of "' + name(link) + '" ends ' + (ring - innerHeight).toFixed(1) + ' px below the screen');
  }
  document.activeElement.blur();
  return { problems, margins: [left, innerWidth - right], drawings };
}

// The closed home with its text enlarged (the reader's text size, not the page zoom): the band grows with
// its doors, nothing is written over something else and the page does not scroll sideways.
function readEnlarged(scale) {
  const box = selector => document.querySelector(selector).getBoundingClientRect();
  const nodes = [...document.querySelectorAll('.hero-band *, .home-sections > details > summary *, .site-footer *')].filter(node => !node.closest('svg'));
  const sizes = nodes.map(node => parseFloat(getComputedStyle(node).fontSize));
  nodes.forEach((node, i) => { node.style.fontSize = sizes[i] * scale + 'px'; });
  const problems = [], over = [box('.hero-doors').bottom - box('.hero-band').bottom, box('.hero-contacts').bottom - box('.hero-motto').top];
  if (over[0] > .5) problems.push('the doors end ' + Math.round(over[0]) + ' px below their band');
  if (innerWidth < 1000 && over[1] > .5) problems.push('the motto is ' + Math.round(over[1]) + ' px over the contacts');
  const sideways = document.documentElement.scrollWidth - innerWidth;
  if (sideways > 0) problems.push('the page scrolls ' + sideways + ' px sideways');
  return problems.map(problem => 'Text at ' + scale * 100 + '%: ' + problem);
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
  // On the home that is who I am, the map of the four doors, the two section rows and the footer's row,
  // and it holds at ten more sizes, from a small phone to a full HD desktop. The tester page counts each
  // of its two paths, open, as a screen of its own.
  const screens = [{ width: 390, height: 664 }, { width: 768, height: 1024 }, { width: 1280, height: 720 }, viewports[0]];
  const homeScreens = [...screens, ...[[360, 640], [375, 667], [393, 659], [412, 915], [600, 900], [820, 1180], [1024, 768], [1366, 768], [1536, 864], [1920, 1080]]
    .map(([width, height]) => ({ width, height }))];
  // Long by nature, so they may scroll, with their first actions in view: the Social Viewer privacy
  // policy (the full text of both editions, its sections already folded; the editions' switch on top)
  // and, on a phone, the four recommendations one under the other (the first with its Amazon link).
  const longByNature = new Map([
    ['/projects/social-viewer/privacy/', { when: () => true, inView: '.policy-editions a' }],
    ['/uses/', { when: viewport => viewport.width < 600, inView: '.detail-pick a' }],
  ]);
  const tester = '/projects/social-viewer/test/';
  const firstScreens = [...routes.filter(route => !route.stub && route.path !== '/styleguide/').map(route => route.path),
    tester + '#returning', tester + '#first-time'];
  for (const path of firstScreens) for (const lang of langs) for (const viewport of path === '/' ? homeScreens : screens) {
    const page = await browser.newPage({ viewport, locale: lang, reducedMotion: 'reduce', deviceScaleFactor: 1, serviceWorkers: 'block' });
    try {
      const network = await isolateNetwork(page.context(), origin);
      await visit(page, origin, path, lang);
      const long = longByNature.get(path);
      const measured = await page.evaluate(inView => {
        const shown = node => node.checkVisibility({ visibilityProperty: true });
        const below = [...document.querySelectorAll('a[href], button, summary, input, select, textarea')]
          .filter(node => shown(node) && node.getBoundingClientRect().bottom > innerHeight + .5)
          .map(node => (node.textContent.trim() || node.getAttribute('aria-label') || node.tagName).replace(/\s+/g, ' ').slice(0, 30));
        const first = inView && [...document.querySelectorAll(inView)].find(shown);
        return {
          overflow: Math.max(0, document.documentElement.scrollHeight - innerHeight),
          footerBottom: Math.round(document.querySelector('.site-footer').getBoundingClientRect().bottom),
          below, firstActionBottom: first ? Math.round(first.getBoundingClientRect().bottom) : null,
        };
      }, long?.inView);
      const row = { path: path + ' first screen', lang, width: viewport.width, height: viewport.height, ...measured };
      if (long?.when(viewport)) {
        row.longByNature = true;
        if (!(measured.firstActionBottom <= viewport.height)) row.error = 'Its first action (' + long.inView + ') is below the first screen';
      } else if (measured.overflow || measured.below.length) {
        row.error = 'Scrolls ' + measured.overflow + ' px past the first screen; below its edge: ' + (measured.below.join(', ') || 'no control');
      }
      if (path === '/') {
        const { problems, ...composition } = await page.evaluate(readHome);
        Object.assign(row, composition);
        // The band takes the free height: the footer ends with the screen.
        if (Math.abs(measured.footerBottom - viewport.height) > 1) problems.push('The footer ends at ' + measured.footerBottom + ' px');
        problems.push(...await page.evaluate(readEnlarged, 2));
        if (problems.length) row.error = [row.error, ...problems].filter(Boolean).join('; ');
      }
      rows.push(row);
      network();
    } finally { await page.close(); }
  }
}, { holdRedirects: held, auditScripts: true });
await writeFile(join(out, 'layout.json'), JSON.stringify(rows, null, 2) + '\n');
for (const row of rows.filter(row => row.error)) console.error(row.path, row.lang, row.width, row.error);
const errors = rows.filter(row => row.error).length;
console.log(rows.length + ' page and panel layouts, ' + assets.size + ' distinct image files, ' + errors + ' failures.');
if (errors) process.exitCode = 1;
