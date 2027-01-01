import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileStat } from './qa/serve.mjs';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import vm from 'node:vm';
import { validateCanonical, validateMigration } from './validate-migration.mjs';
import { isHome, limits, pageBudget } from './budgets.mjs';
import { validateEdition } from './validate-editions.mjs';
import { checkText, designChecks } from './design-checks.mjs';
import { validateHomeCatalogue } from './validate-home.mjs';
import { decode, openSite, origin, references, siteRoot, walk } from './qa/site.mjs';

const site = await openSite();
const checkedScripts = new Set();
const dictionaries = {};
for (const lang of ['it', 'en']) {
  dictionaries[lang] = JSON.parse(await readFile(new URL(`../data/i18n/${lang}.json`, import.meta.url), 'utf8'));
}
const idRefs = ['aria-activedescendant','aria-controls','aria-describedby','aria-details',
  'aria-errormessage','aria-flowto','aria-labelledby','aria-owns','for','headers','list','form'];

function checkScript(source, filename, module = false) {
  if (!module) { new vm.Script(source, { filename }); return; }
  const result = spawnSync(process.execPath, ['--input-type=module','--check'], { input: source, encoding: 'utf8' });
  assert.equal(result.status, 0, `${filename}: ${result.stderr}`);
}

const inlineCss = [];
// The places with an accent of their own: the pages that name one, and the home's tabs but the first.
const places = new Set();
let homeStyles;
let count = 0;
for await (const file of walk(siteRoot)) {
  if (!file.endsWith('.html')) continue;
  count++;
  const { source, elements, ids, route } = await site.document(file);
  const budget = await pageBudget(site, { route, source, elements });
  console.log(route + ': ' + budget.bytes + ' HTML+CSS+JS bytes' + (budget.load ? ', initial resources ' + budget.load.bytes + ' bytes / ' + budget.load.requests + ' requests' : ''));
  if (route === '/') homeStyles = budget.styles.map(sheet => sheet.css).join('\n');
  for (const { name, attrs } of elements) if (name === 'body' && attrs['data-accent']) places.add(attrs['data-accent']);
  assert.equal(new Set(ids).size, ids.length, `${route}: unique HTML and SVG IDs`);
  assert.equal(elements.filter(e => e.name === 'h1').length, 1, `${route}: one primary heading`);
  validateCanonical(elements, route, site.redirects.get(route));
  for (const match of source.matchAll(/\bdata:[^"')\s<>]+/gi)) {
    assert.ok(Buffer.byteLength(match[0]) <= 2048, `${route}: data URI exceeds 2 KB`);
  }

  // A page with an edition for each language is written in its own; any other carries both dictionaries.
  const edition = await validateEdition(site, { source, elements, route }, dictionaries);
  const translations = JSON.parse(elements.find(e => e.name === 'script' && e.attrs.id === 'page-i18n')?.body || '{}');
  const visibleText = source.replace(/<!--[^]*?-->|<(script|style)\b[^>]*>[^]*?<\/\1>/gi, '').replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, ' ');
  checkText(decode(visibleText), route);
  for (const [lang, copy] of Object.entries(translations)) for (const [key, value] of Object.entries(copy)) checkText(value, route + ' ' + lang + ' ' + key);
  const preloads = elements.filter(e => e.name === 'link' && e.attrs.rel === 'preload' && e.attrs.as === 'font').map(e => e.attrs.href).sort();
  assert.deepEqual(preloads, isHome(route) ? ['/assets/fonts/gelasio-latin-400-italic.woff2', '/assets/fonts/gelasio-latin-400-normal.woff2'] : []);
  if (route === '/styleguide/') assert.ok(elements.some(e => e.name === 'meta' && e.attrs.name === 'robots' && e.attrs.content.includes('noindex')), 'QA route must be noindex');
  const redirect = site.map.redirects.find(item => item.from === route);
  if (!redirect) {
    assert.ok(elements.some(e => e.name === 'main' && e.attrs.id && elements.some(a => a.name === 'a' && a.attrs.class?.split(/\s+/).includes('skip') && a.attrs.href === '#' + e.attrs.id)), route + ': skip link to main');
    for (const landmark of ['header', 'nav', 'main', 'footer']) assert.ok(elements.some(e => e.name === landmark), route + ': missing ' + landmark);
  }
  let heading = 0, priority = 0;
  const used = new Set();
  for (const { name, attrs, body } of elements) {
    if (/^h[1-6]$/.test(name)) {
      const level = Number(name[1]);
      assert.ok(level <= heading + 1, route + ': heading jump to ' + name);
      heading = level;
    }
    if (name === 'img') {
      assert.ok(Object.hasOwn(attrs, 'alt') && /^[1-9]\d*$/.test(attrs.width) && /^[1-9]\d*$/.test(attrs.height), route + ': missing image dimensions or alt ' + attrs.src);
      const high = attrs.fetchpriority === 'high';
      // Lazy by default; the picks of "Cosa uso" are eager too, the largest pictures of its first screen.
      assert.equal(attrs.loading, high || attrs.src.startsWith('/assets/uses/') ? 'eager' : 'lazy', route + ': image priority ' + attrs.src);
      if (high) priority++;
    }
    if (name === 'script' && attrs.src) assert.ok(attrs.type === 'module' || 'defer' in attrs, route + ': parser-blocking script');
    if (name === 'style') inlineCss.push(body);
    if (attrs.style) inlineCss.push(`inline { ${attrs.style} }`);
    for (const attr of ['alt', 'aria-label', 'title']) if (attrs[attr]) checkText(attrs[attr], route + ' ' + attr);
    if (attrs.style && ['a','button'].includes(name)) {
      const height = attrs.style.match(/min-height:\s*([\d.]+)px/i);
      if (height) assert.ok(Number(height[1]) >= 44, route + ': undersized inline target');
    }
    for (const key of idRefs) if (attrs[key]) {
      for (const id of attrs[key].trim().split(/\s+/)) assert.ok(ids.includes(id), `${route}: missing ${key} target ${id}`);
    }
    for (const value of Object.values(attrs)) {
      for (const match of value.matchAll(/url\(\s*['"]?#([^'")\s]+)/g)) assert.ok(ids.includes(match[1]), `${route}: missing SVG target ${match[1]}`);
      if (value.startsWith('data:')) assert.ok(Buffer.byteLength(value) <= 2048, `${route}: data URI exceeds 2 KB`);
    }
    for (const attr of ['data-i18n','data-label','data-meta-i18n']) if (attr in attrs) {
      const key = attrs[attr];
      used.add(key);
      for (const lang of ['it','en']) {
        assert.equal(typeof dictionaries[lang][key], 'string', `${route}: missing ${lang} dictionary entry ${key}`);
        if (!edition) assert.equal(typeof translations[lang]?.[key], 'string', `${route}: missing inline ${lang} translation ${key}`);
      }
    }
    const resource = name === 'script' ? attrs.src : name === 'link' ? attrs.href : undefined;
    const embeddedIcon = name === 'link' && attrs.rel === 'icon' && resource?.startsWith('data:image/');
    if (resource !== undefined && !embeddedIcon) assert.equal(new URL(resource, origin + route).origin, origin, `${route}: external ${name} ${resource}`);
    if (name === 'script') {
      if (attrs.src) {
        const script = await site.resolveFile(new URL(attrs.src, origin + route));
        if (!checkedScripts.has(script)) {
          checkScript(await readFile(script, 'utf8'), script, attrs.type === 'module');
          checkedScripts.add(script);
        }
      } else if (['application/ld+json','application/json','importmap'].includes(attrs.type)) JSON.parse(body);
      else checkScript(body, route, attrs.type === 'module');
    }
  }
  assert.ok(priority <= 1, route + ': more than one high priority image');
  if (!edition) for (const lang of ['it','en']) assert.deepEqual(Object.keys(translations[lang] || {}).sort(), [...used].sort(), `${route}: page-scoped ${lang} copy`);
  // Every link that leaves the site opens in a new tab, and says so.
  if (!redirect) for (const { attrs } of elements.filter(e => e.name === 'a' && /^https?:/.test(e.attrs.href))) {
    assert.ok(attrs.target === '_blank' && attrs.rel.split(' ').includes('noopener') && attrs['aria-describedby'] === 'new-tab', `${route}: ${attrs.href} opens in a new tab`);
  }
  for (const ref of references(elements)) {
    const { kind } = await site.check(ref, route);
    if (!ref.navigation) assert.notEqual(kind, 'external', `${route}: external resource ${ref.value}`);
  }
  assert.ok(!/(?:href|src)=["'](?:https?:\/\/(?:localhost|127\.0\.0\.1)|file:)/i.test(source), `${route}: no local URLs`);
}
assert.ok(count > 0, 'Build at least one page');
await validateMigration(site);

const html = await readFile(join(siteRoot, 'index.html'), 'utf8');
validateHomeCatalogue(html);
const english = await readFile(join(siteRoot, 'en/index.html'), 'utf8');
for (const [, tab] of html.matchAll(/role="tab"[^>]*data-panel="([\w-]+)"/g)) if (tab !== 'software') places.add(tab);
assert.equal(places.size, 3, 'Modding, Research and Lessons have their accent');
const tokens = await designChecks(siteRoot, inlineCss, places);
assert.doesNotMatch(html, /href=["']\/styleguide\//, 'QA route in public navigation');
assert.doesNotMatch(await readFile(join(siteRoot,'sitemap.xml'),'utf8'), /\/styleguide\//);
const css = homeStyles;
const i18n = await readFile(join(siteRoot, 'scripts/i18n.js'), 'utf8');
// V3 renders every project, mod and paper inside the home (V2: 120 KB with three examples per tab).
// V4: 170 KB, for the four certificates added to the fan (about 850 bytes each) and room for new mods;
// 180 KB for the four paragraphs of "Chi sono" (about 4 KB in both languages) and about ten more mods.
// V5: 195 KB (approved by Maurizio), for the "Su di me" carousel, the original marks, the fifth slide,
// the extra figures, the reviews and three more certificates; then 200 KB (approved). Since 30/11/2026
// the limit also grows with the published mods (modAllowance in budgets.mjs).
for (const markup of [html, english]) assert.ok(Buffer.byteLength(markup) <= limits.homeHtmlBytes, 'Home HTML exceeds ' + limits.homeHtmlBytes + ' bytes');
assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*no(?:index|follow)/i.test(html), 'Production must be indexable');
assert.match(html, /<link rel="canonical" href="https:\/\/falker47\.github\.io\/"/);
assert.match(html, /<meta name="google-site-verification" content="[^"]+"/);
assert.ok(!/<title>[^<]*(?:Blueprint|Preview)/i.test(html), 'Use the public site title');
const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.deepEqual(structured['@graph'].find(item => item['@type'] === 'Person')?.jobTitle,
  ['AI Engineer', 'Ricercatore indipendente'], 'Person.jobTitle must name both roles');
assert.match(css, /prefers-reduced-motion:\s*reduce/);
assert.doesNotMatch(html, /12k\+/, 'Do not ship stale 12k+ totals as the unique-download fallback');
const nexusClient = await readFile(join(siteRoot, 'scripts/nexus-downloads.mjs'), 'utf8');
const homeModules = (await site.document(join(siteRoot, 'index.html'))).elements.filter(e => e.name === 'script' && e.attrs.type === 'module');
assert.ok(homeModules.some(e => e.body.endsWith(nexusClient)), 'Home runs the published live Nexus client');
assert.match(i18n, /document\.dispatchEvent\(new Event\('portfolio:languagechange'\)\)/, 'Language toggle must preserve fetched Nexus totals');
assert.match(html, /<a class="skip"[^>]*href="#main"|<a[^>]*href="#main"[^>]*class="skip"/);
// The island's background is rendered in the ground's colour (make-images.mjs), so the picture has no visible edge.
assert.equal(tokens.get('--bg'), '#071525', 'Render the island again when the ground changes');
assert.match(html, /<meta name="theme-color" content="#071525">/, 'The browser bar follows the home ground');
assert.match(css, /\.island-picture\{[^}]*mask:[^}]*intersect/, 'The outer edge of the island fades into the ground');
assert.doesNotMatch(html, /<video\b/i, 'Video stays forbidden');

// Keep the Node-only static validator available in a bare checkout. CI and the
// shared QA installation also exercise actual cold Chromium loads against _site.
if (process.env.QA_CHROME_PATH || await fileStat(join(homedir(), 'qa-tools', 'chrome-path.txt'))) {
  const { verifyHomeLoad } = await import('./qa/home-budget.mjs');
  await verifyHomeLoad(site);
}
console.log(`Validated ${count} HTML page(s), ${checkedScripts.size} browser scripts.`);
