import assert from 'node:assert/strict';
import { runOffline, runReflow } from './shared-a11y.mjs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { options, viewports, visit, withBrowser } from './browser.mjs';
import { isolateNetwork } from './network.mjs';
import snapshot from '../../data/nexus-downloads.json' with { type: 'json' };
import certificates from '../../data/certifications.json' with { type: 'json' };
import research from '../../data/research.json' with { type: 'json' };
import tutoring from '../../data/tutoring.json' with { type: 'json' };
import italianCopy from '../../data/i18n/it.json' with { type: 'json' };
import englishCopy from '../../data/i18n/en.json' with { type: 'json' };
import { aggregateRating, formatScore } from '../../src/lib/rating.mjs';

const { pages, langs, out } = await options();
const rating = aggregateRating(tutoring.ratings);
const checks = [];
const active = locator => locator.evaluate(el => el === document.activeElement);
const controls = ':is(.site-header,.work-tabs,.picker-bar,.card-links,.rail,.deck,.site-footer,.detail-top,.detail-crumbs) :is(a[href],button):visible';
const minTargets = page => page.locator(controls).evaluateAll(nodes => Math.min(...nodes.map(el => el.getBoundingClientRect().height)));
const panelIds = ['software', 'modding', 'research', 'teaching'];
const headerLinks = ['#progetti', '/research/', '#chi-sono', '/uses/'];
const offset = 76;
const settled = (page, selector) => page.waitForFunction(query => {
  const details = document.querySelector(query);
  return details.open && !details.getAnimations().length;
}, selector);

async function openWork(page) {
  const work = page.locator('details.work');
  if (!await work.evaluate(el => el.open)) await work.locator(':scope > summary').click();
  await settled(page, 'details.work');
}

async function checkTabs(page) {
  await openWork(page);
  const tabs = page.getByRole('tab');
  assert.equal(await tabs.count(), 4);
  assert.equal(await page.getByRole('tabpanel').count(), 1, 'One panel at a time');
  await tabs.first().focus();
  for (const [key, i] of [['End', 3], ['ArrowRight', 0], ['ArrowLeft', 3], ['Home', 0]]) {
    await page.keyboard.press(key);
    assert.ok(await active(tabs.nth(i)));
    assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true');
    assert.ok(await page.locator('#panel-' + panelIds[i]).isVisible());
  }
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').getAttribute('role'), 'tabpanel');
  for (const tab of await tabs.all()) {
    await tab.click();
    assert.ok(await minTargets(page) >= 44, 'Targets in ' + await tab.innerText());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
  }
  await tabs.first().click();
}

// V4: every count in the three panels is the same tile: one height, radius, outline width, glyph
// and number size; a tile that opens a page ends with its arrow. The first panel sets the measure.
let tileMeasure;
async function checkTiles(scope, name) {
  const tiles = await scope.locator('.results-row .result:visible').evaluateAll(nodes => nodes.map(node => {
    const style = getComputedStyle(node);
    const glyph = node.firstElementChild;
    // V5: on a phone the two Modding toggles share half a row and show no drawing; every other
    // tile keeps the same drawing width.
    const width = glyph.getBoundingClientRect().width;
    return {
      measure: [node.getBoundingClientRect().height, style.borderTopLeftRadius, style.borderTopWidth, width || 'none',
        getComputedStyle(node.querySelector('.result-value')).fontSize].join(' '),
      bare: !width && node.matches('#panel-modding .picker-toggle') && innerWidth < 700,
      glyph: glyph.matches('svg.result-icon, svg.brand'), link: node.matches('a'), arrow: node.lastElementChild.matches('.result-arrow'),
    };
  }));
  assert.ok(tiles.length, name + ' has count tiles');
  tileMeasure ??= tiles.find(tile => !tile.bare).measure;
  for (const tile of tiles) {
    assert.equal(tile.bare ? tile.measure.replace(' none ', ' ' + tileMeasure.split(' ')[3] + ' ') : tile.measure, tileMeasure, name + ' tiles share one size');
    assert.ok(tile.glyph, name + ' tiles open with their drawing or mark');
    assert.equal(tile.arrow, tile.link, name + ' only linked tiles end with an arrow');
  }
  assert.ok(Number.parseFloat(tileMeasure) >= 44, 'Tiles are 44 px targets');
}

// V4: the buttons are the foot of each card: one to three per row, rows filling the card's width,
// each a 44 px target showing its whole label, the platform mark first or the arrow last.
async function checkCardButtons(scope, name) {
  const cards = await scope.locator('.card-links').evaluateAll(nodes => nodes.map(row => {
    const card = row.closest('.card').getBoundingClientRect();
    const strip = row.getBoundingClientRect();
    const links = [...row.children].map(link => {
      const box = link.getBoundingClientRect();
      return { top: Math.round(box.top), left: box.left, right: box.right, height: box.height, whole: link.scrollWidth <= link.clientWidth + 1,
        brand: link.hasAttribute('data-brand'), first: link.firstElementChild?.matches('svg.brand') ?? false, last: link.lastElementChild?.matches('svg.icon') ?? false };
    });
    return { title: row.closest('.card').querySelector('h4').textContent.trim(), inset: [strip.left - card.left, card.right - strip.right],
      edges: [strip.left + row.clientLeft, strip.left + row.clientLeft + row.clientWidth], links };
  }));
  assert.ok(cards.length, name + ' has cards');
  for (const { title, inset, edges, links } of cards) {
    const label = name + ' · ' + title;
    assert.ok(links.length >= 1 && links.length <= 3, label + ': one to three buttons');
    assert.ok(inset.every(gap => gap >= 0 && gap <= 1.5), label + ': the buttons span the card');
    const rows = Map.groupBy(links, link => link.top);
    for (const row of rows.values()) {
      assert.ok(row.length <= 3, label + ': at most three in a row');
      assert.ok(Math.abs(row[0].left - edges[0]) < 1 && Math.abs(row.at(-1).right - edges[1]) < 1, label + ': each row fills the card');
    }
    for (const link of links) {
      assert.ok(link.height >= 44, label + ': 44 px target');
      assert.ok(link.whole, label + ': whole label');
      assert.ok(link.brand ? link.first && !link.last : link.last && !link.first, label + ': the mark leads, the arrow ends');
    }
  }
}

// The arrows show only while the rail has cards out of view (phones scroll by touch, without arrows).
async function railFollows(page, picker, name, scrolling) {
  await page.waitForFunction(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  const scrolls = await picker.locator('.picker-group:visible .rail-track').evaluate(node => node.scrollWidth > node.clientWidth + 2);
  if (scrolling !== undefined) assert.equal(scrolls, scrolling, name + ' rail scrolls');
  if (page.viewportSize().width >= 600) assert.equal(await picker.locator('.picker-group:visible .rail-step:visible').count(), scrolls ? 2 : 0, name + ' arrows');
}

// The counts are the toggles: one group of cards shows at a time.
async function checkPickers(page) {
  tileMeasure = undefined;
  await openWork(page);
  for (const [panel, groups] of [['software', ['app', 'game', 'tool']], ['modding', ['mod', 'translation']]]) {
    await page.locator('#tab-' + panel).click();
    const picker = page.locator('#panel-' + panel + ' .picker');
    const toggles = picker.locator('.picker-toggle');
    assert.deepEqual(await toggles.evaluateAll(nodes => nodes.map(node => node.dataset.group)), groups);
    assert.deepEqual(await toggles.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-pressed'))), groups.map((_, i) => String(i === 0)));
    // The pressed tile is outlined in the accent of its place, the others in the neutral rule.
    const [pressed, ...others] = await toggles.evaluateAll(nodes => nodes.map(node => getComputedStyle(node).borderTopColor));
    const [accent, rule] = await picker.evaluate(node => ['--blue', '--rule'].map(name => {
      const probe = node.appendChild(document.createElement('i'));
      probe.style.color = 'var(' + name + ')';
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    }));
    assert.equal(pressed, accent, panel + ' pressed tile uses the accent of its place');
    assert.ok(others.every(colour => colour === rule), panel + ' other tiles are outlined in the rule');
    await checkTiles(page.locator('#panel-' + panel), panel);
    for (const group of [...groups].reverse()) {
      await picker.locator('.picker-toggle[data-group="' + group + '"]').click();
      await checkCardButtons(picker.locator('.picker-group:visible'), panel + ' ' + group);
      assert.deepEqual(await picker.locator('.picker-group:visible').evaluateAll(nodes => nodes.map(node => node.dataset.group)), [group]);
      assert.equal(await picker.locator('.picker-toggle[aria-pressed="true"]').getAttribute('data-group'), group);
      const expected = Number(await picker.locator('.picker-toggle[data-group="' + group + '"] .result-value').innerText());
      assert.equal(await picker.locator('.picker-group:visible .card').count(), expected, group + ' cards match the count');
      await railFollows(page, picker, group);
    }
    // The arrows move the row on wider screens; a phone scrolls it by touch.
    const rail = picker.locator('.picker-group:visible .rail');
    const track = rail.locator('.rail-track');
    assert.equal(await track.evaluate(node => getComputedStyle(node).scrollSnapType), 'x mandatory');
    const steps = rail.locator('.rail-step');
    if (page.viewportSize().width < 600) assert.equal(await steps.locator('visible=true').count(), 0, 'Arrows are hidden on phones');
    else if (await track.evaluate(node => node.scrollWidth > node.clientWidth + 4)) {
      assert.ok(await steps.first().isDisabled(), 'The row starts at its first card');
      await steps.last().click();
      await page.waitForFunction(node => node.scrollLeft > 0, await track.elementHandle());
      await page.waitForFunction(node => !node.disabled, await steps.first().elementHandle());
      await steps.first().click();
      await page.waitForFunction(node => node.scrollLeft <= 2, await track.elementHandle());
    }
    // Cards sit side by side: on desktop four fill the row and a fifth shows its edge; 78% of the row on a phone.
    const [card, row, count] = await track.evaluate(node => [node.querySelector('.card').getBoundingClientRect().width, node.clientWidth, node.children.length]);
    if (page.viewportSize().width < 600) assert.ok(card / row <= .8 && card / row > .7, panel + ' phone card ' + card / row);
    else if (panel === 'software') assert.ok(Math.abs(card - (row - 48) / (count > 4 ? 4.2 : 4)) < 2, 'software card width ' + card);
    if (panel === 'software') {
      // App shows its four cards whole at 1440 px; narrower, its rail scrolls again and the arrows come back.
      if (page.viewportSize().width >= 1000) {
        const size = page.viewportSize();
        await page.setViewportSize({ width: 800, height: size.height });
        await railFollows(page, picker, 'app at 800 px', true);
        await page.setViewportSize(size);
        await railFollows(page, picker, 'app');
      }
      // V5: a project with its own page shows "Scheda" on its cover, and the cover opens that page.
      await picker.locator('.picker-toggle[data-group="app"]').click();
      const covers = await picker.locator('.picker-group:visible .card').evaluateAll(cards => cards.map(card => {
        const cover = card.querySelector('.card-cover').getBoundingClientRect();
        card.scrollIntoView({ block: 'center', inline: 'nearest' });
        const box = card.querySelector('.card-cover').getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('a');
        const chip = card.querySelector('.cover-chip')?.getBoundingClientRect();
        return { page: card.querySelector('h4 a')?.getAttribute('href') ?? null, hit: hit ? hit.getAttribute('href') : null,
          chip: chip ? chip.top >= box.top && chip.right <= box.right + 1 && chip.bottom <= box.bottom && cover.width > 0 : null };
      }));
      for (const cover of covers) {
        assert.equal(cover.hit, cover.page, 'The cover opens ' + (cover.page ?? 'nothing'));
        assert.equal(cover.chip, cover.page ? true : null, 'The "Scheda" label sits on the cover of ' + cover.page);
      }
    }
  }
  // Research (V5): the paper count is the same tile; the papers and the OEIS contributions are project cards in a rail,
  // side by side on a phone like the other tabs, ending with the same buttons.
  await page.locator('#tab-research').click();
  await checkTiles(page.locator('#panel-research'), 'research');
  await checkCardButtons(page.locator('#panel-research .rail-papers'), 'research');
  const papers = await page.locator('#panel-research .rail-papers .card').evaluateAll(cards => cards.map(card => card.getBoundingClientRect()).map(box => ({ top: box.top, width: box.width })));
  assert.equal(papers.length, research.papers.length + research.sequences.length);
  assert.ok(papers.every(card => Math.abs(card.top - papers[0].top) < 1), 'The papers sit side by side');
  const row = await page.locator('#panel-research .rail-track').evaluate(node => node.clientWidth);
  if (page.viewportSize().width < 600) assert.ok(papers[0].width / row <= .8 && papers[0].width / row > .7, 'phone paper card ' + papers[0].width / row);
  else if (page.viewportSize().width >= 1000) assert.ok(Math.abs(papers[0].width - (row - 48) / 4) < 2, 'paper card width ' + papers[0].width);
  // Lessons (V5): from 900 px the two portals sit side by side.
  await page.locator('#tab-teaching').click();
  const portals = await page.locator('#panel-teaching .feedback-result').evaluateAll(cards => cards.map(card => card.getBoundingClientRect().top));
  if (page.viewportSize().width >= 900) assert.ok(Math.abs(portals[0] - portals[1]) < 1, 'The two portals sit side by side');
  else assert.ok(portals[1] > portals[0], 'On a phone the portals stack');
  await page.locator('#tab-software').click();
}

async function checkCertificates(page) {
  const cards = page.locator('#certificazioni .deck-card');
  assert.equal(await cards.count(), certificates.length);
  const front = page.locator('.fact-front');
  const named = async () => [await front.locator('.front-title').innerText(), await front.locator('.front-meta').innerText()];
  const meta = card => card.issuer + ' · ' + card.year;
  const place = () => page.locator('.deck-ring [data-front]').evaluate(item => Number(item.style.getPropertyValue('--i')));
  assert.equal(await page.locator('.deck-ring [data-front]').count(), 1, 'One card in front');
  // A mouse at a side keeps the ring turning, so every card passes in front; in the middle it stops there.
  if (page.viewportSize().width >= 700) {
    const box = await page.locator('.deck-ring').boundingBox();
    const at = share => page.mouse.move(box.x + box.width * share, box.y + box.height * .6, { steps: 3 });
    for (const side of [.97, .03]) {
      const seen = new Set();
      await at(side);
      for (let tries = 0; tries < 200 && seen.size < certificates.length; tries++) { seen.add(await place()); await page.waitForTimeout(30); }
      assert.equal(seen.size, certificates.length, 'A still pointer at a side leafs through every certificate');
    }
    await at(.5);
    await page.waitForTimeout(500);
    const stopped = await place();
    await page.waitForTimeout(700);
    assert.equal(await place(), stopped, 'The ring rests with the pointer in the middle');
    assert.deepEqual(await named(), [certificates[stopped].title, meta(certificates[stopped])], 'The words name the card in front');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * .7);
    await page.getByRole('dialog').waitFor();
    assert.equal(await page.getByRole('dialog').locator('h3').innerText(), certificates[stopped].title + ' - ' + certificates[stopped].issuer + ', ' + certificates[stopped].year, 'A click enlarges the card in front');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.mouse.move(1, 1);
  }
  const trigger = cards.last();
  // The keyboard brings its card to the front.
  await page.keyboard.press('Tab');
  await trigger.focus();
  assert.deepEqual(await named(), [certificates.at(-1).title, meta(certificates.at(-1))], 'The focused card comes to the front');
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  const image = dialog.locator('.viewer-stage img');
  assert.ok(await image.evaluate(img => img.decode().then(() => img.naturalWidth > 0)));
  const heading = card => `${card.title} - ${card.issuer}, ${card.year}`;
  assert.equal(await dialog.locator('h3').innerText(), heading(certificates.at(-1)));
  assert.equal(await image.getAttribute('alt'), await trigger.locator('img').getAttribute('alt'));
  const count = () => dialog.locator('.viewer-count').innerText();
  assert.equal(await count(), certificates.length + ' / ' + certificates.length);
  await page.keyboard.press('ArrowRight');
  assert.equal(await count(), '1 / ' + certificates.length);
  assert.equal(await dialog.locator('h3').innerText(), heading(certificates[0]));
  assert.equal(new URL(await image.getAttribute('src'), page.url()).pathname, certificates[0].full.src);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await count(), certificates.length + ' / ' + certificates.length);
  await dialog.locator('.viewer-step[data-step="-1"]').click();
  assert.equal(await count(), certificates.length - 1 + ' / ' + certificates.length);
  await dialog.locator('.viewer-step[data-step="1"]').click();
  // A swipe to the left shows the next certificate.
  const box = await dialog.locator('.viewer-stage').boundingBox();
  await page.mouse.move(box.x + box.width * .7, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .3, box.y + box.height / 2);
  await page.mouse.up();
  assert.equal(await count(), '1 / ' + certificates.length);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await active(trigger), 'Focus returns to the card');
  await trigger.press('Enter');
  await dialog.getByRole('button').first().press('Enter');
  await dialog.waitFor({ state: 'hidden' });
  // The dialog's close event returns focus asynchronously; let it settle first.
  await page.waitForFunction(() => document.activeElement?.matches('.deck-card'));
  assert.ok(await active(trigger));
}

async function checkFragments(page, origin, lang) {
  const top = selector => page.locator(selector).evaluate(el => el.getBoundingClientRect().top);
  const arrived = async (selector, label) => {
    // The target stops 76 px below the top, unless the page ends first.
    await page.waitForFunction(({ query, offset }) => {
      const y = document.querySelector(query).getBoundingClientRect().top;
      const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 1;
      return Math.abs(y - offset) <= 2 || (end && y >= offset - 2 && y < innerHeight);
    }, { query: selector, offset }, { timeout: 5000 }).catch(async () => { throw Error(label + ' stops at ' + await top(selector)); });
  };
  // "Su di me" fills the screen: a link to it, or to a part of it, shows the whole section under the 64 px header.
  const framed = label => page.waitForFunction(() => {
    const { top, bottom } = document.querySelector('.about-content').getBoundingClientRect();
    return top >= 63 && bottom <= innerHeight + 1;
  }, null, { timeout: 5000 }).catch(async () => { throw Error(label + ' stops with the section at ' + await top('.about-content')); });
  for (const id of ['chi-sono', 'contatti', 'certificazioni']) {
    await page.goto('about:blank');
    await visit(page, origin, '/#' + id, lang);
    assert.ok(await page.locator('#chi-sono').evaluate(el => el.open), '#' + id + ' opens Chi sono');
    await framed('/#' + id);
    // The certificates are on the second islet, where the link leads; the contacts are above the journey.
    assert.equal(await page.locator('.about-index').textContent(), id === 'certificazioni' ? '2' : '1', '/#' + id + ' stop');
  }
  await checkCertificates(page);
  for (const [id, tab] of [['progetti', 'software'], ['ricerca', 'research']]) {
    await page.goto('about:blank');
    await visit(page, origin, '/#' + id, lang);
    assert.ok(await page.locator('#progetti').evaluate(el => el.open), '#' + id + ' opens the projects');
    assert.equal(await page.locator('#tab-' + tab).getAttribute('aria-selected'), 'true', '#' + id + ' selects ' + tab);
    assert.equal(await page.locator('#chi-sono').evaluate(el => el.open), false);
    await arrived('#progetti', '/#' + id);
  }
  // The four places of the island and the header links do the same without leaving the page. A place opens
  // on its name and on its building (the middle of its box).
  for (const [index, id] of ['software', 'modding', 'research', 'teaching'].entries()) {
    await page.goto('about:blank');
    await visit(page, origin, '/', lang);
    await page.locator('.place-' + id + (index % 2 ? '' : ' .place-name')).click();
    await settled(page, 'details.work');
    assert.equal(await page.locator('#tab-' + id).getAttribute('aria-selected'), 'true', 'The island opens ' + id);
    await arrived('#progetti', 'island ' + id);
    assert.equal(new URL(page.url()).hash, '#panel-' + id);
    assert.equal(new URL(page.url()).searchParams.get('lang'), lang, 'The language stays in the address');
  }
  // With the section already open, a place changes its tab and brings the title back to its stop.
  await page.locator('.place-modding').click();
  await arrived('#progetti', 'island modding, section open');
  const phone = page.viewportSize().width < 700;
  if (phone) await page.locator('.menu-button').click();
  await page.locator('.site-nav a[href="#progetti"]').click();
  await page.waitForFunction(() => document.getElementById('tab-software').getAttribute('aria-selected') === 'true');
  await arrived('#progetti', 'header #progetti');
  if (phone) assert.equal(await page.locator('.menu-button').getAttribute('aria-expanded'), 'false', 'A link closes the menu');
  if (phone) await page.locator('.menu-button').click();
  await page.locator('.site-nav a[href="#chi-sono"]').click();
  await settled(page, '#chi-sono');
  await framed('header #chi-sono');
}

async function checkMenu(page) {
  const button = page.locator('.menu-button');
  const links = page.locator('.site-nav a');
  assert.equal(await links.count(), headerLinks.length);
  if (page.viewportSize().width >= 700) {
    assert.equal(await button.isVisible(), false);
    assert.equal(await links.locator('visible=true').count(), headerLinks.length);
    return;
  }
  assert.equal(await button.getAttribute('aria-expanded'), 'false');
  assert.equal(await button.getAttribute('aria-controls'), 'site-nav');
  assert.equal(await links.locator('visible=true').count(), 0, 'Links wait behind the menu button');
  await button.press('Enter');
  assert.equal(await button.getAttribute('aria-expanded'), 'true');
  assert.equal(await links.locator('visible=true').count(), headerLinks.length);
  assert.ok(await links.evaluateAll(nodes => Math.min(...nodes.map(node => node.getBoundingClientRect().height))) >= 44);
  await page.keyboard.press('Tab');
  assert.ok(await active(links.first()), 'The links follow the button in the tab order');
  await page.keyboard.press('Escape');
  assert.equal(await button.getAttribute('aria-expanded'), 'false');
  assert.ok(await active(button), 'Escape returns to the button');
  await button.click();
  // Below the open menu, which now holds four links.
  await page.locator('main').click({ position: { x: 5, y: 300 } });
  assert.equal(await button.getAttribute('aria-expanded'), 'false', 'A click outside closes the menu');
}

async function checkLiveNexus(page, origin, lang) {
  const stats = { ...snapshot, uniqueModDownloads: snapshot.uniqueModDownloads + 123, modCount: snapshot.modCount + 2, checkedOn: '2031-02-03' };
  await page.route('https://raw.githubusercontent.com/falker47/falker47.github.io/main/data/nexus-downloads.json',
    route => route.fulfill({ json: stats, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto('about:blank');
  await visit(page, origin, '/', lang);
  await openWork(page);
  await page.locator('#tab-modding').click();
  for (const language of [lang, lang === 'it' ? 'en' : 'it']) {
    await page.locator(`button[data-lang="${language}"]`).click();
    // V4: the live total shows in the Modding tile and in the "Chi sono" figure.
    await page.waitForFunction(({ downloads }) => [...document.querySelectorAll('[data-i18n="moddingNumber"]')].every(node => node.textContent === downloads),
      { downloads: new Intl.NumberFormat(language).format(stats.uniqueModDownloads) });
    // The tutoring rating follows the language: 5,0 / 5.0 and the review count in words.
    const copy = language === 'it' ? italianCopy : englishCopy;
    assert.deepEqual(await page.locator('.fact-tutoring').evaluate(el => [el.querySelector('.fact-value').textContent, el.querySelector('.fact-label').textContent]),
      [formatScore(rating.score, language) + ' ' + copy.ratingOutOf, copy[rating.count === 1 ? 'ratingReviewsOne' : 'ratingReviewsOther'].replace('{count}', rating.count)], 'Rating in ' + language);
  }
}

// V5: the carousel's height transition runs only with motion, and the main pass reduces motion.
// The keyboard goes from the contacts to the path and, at the second stop, back into the certificates: the
// focused card stays in view and the stage keeps its scroll at 0. Open "Su di me" after switching language while it was closed: the opening ends at
// the height the section settles at, with no snap.
async function checkCarouselMotion(browser, origin, viewport) {
  const context = await browser.newContext({ viewport, locale: 'it', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await visit(page, origin, '/', 'it');
    const toggle = () => page.evaluate(async () => {
      const details = document.querySelector('#chi-sono');
      details.querySelector(':scope > summary').click();
      const animation = details.getAnimations()[0];
      const end = animation ? parseFloat(animation.effect.getKeyframes().at(-1).height) : null;
      if (animation) await animation.finished;
      await new Promise(resolve => setTimeout(resolve, 600));
      return { open: details.open, end, final: details.getBoundingClientRect().height };
    });
    let state = await toggle();
    assert.ok(state.open && (state.end === null || Math.abs(state.end - state.final) <= 1), `Opening ends at ${state.end} px and settles at ${state.final} px`);
    await page.locator('#chi-sono > summary').focus();
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.activeElement.matches('#contatti a') && document.querySelector('.about-index').textContent === '1'), 'Tab from the summary reaches the contacts at the first stop');
    // The islets in the distance keep their controls out of the tab order: after the contacts comes the path.
    for (let step = 0; step < 3; step++) await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.activeElement === document.querySelector('.about-chapter')), 'Tab after the contacts reaches the path');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(2000);
    // Back from the path: the button of the certificate in front, then the ring.
    for (let step = 0; step < 3; step++) await page.keyboard.press('Shift+Tab');
    const focus = await page.evaluate(() => {
      const box = document.activeElement.getBoundingClientRect();
      return { card: document.activeElement.matches('.deck-card'), slide: document.querySelector('.about-index').textContent,
        top: box.top, bottom: box.bottom, view: innerHeight, scroll: document.querySelector('.about-rows').scrollTop + document.querySelector('.about-rows').scrollLeft };
    });
    assert.ok(focus.card && focus.slide === '2', 'The certificates come before the path at the second stop');
    assert.ok(focus.top >= 0 && focus.bottom <= focus.view, `The focused card is in view (${Math.round(focus.top)}–${Math.round(focus.bottom)} of ${focus.view} px)`);
    assert.equal(focus.scroll, 0, 'The track keeps its scroll at 0');
    state = await toggle();
    assert.equal(state.open, false);
    await page.locator('button[data-lang="en"]').click();
    state = await toggle();
    assert.ok(state.open && (state.end === null || Math.abs(state.end - state.final) <= 1), `After a language switch the opening ends at ${state.end} px and settles at ${state.final} px`);
  } finally { await context.close(); }
}

// A section opened from its title row comes into view once its opening animation has ended: "Su di
// me" with its whole journey and the path under the 64 px header (the title gives way to them), "I miei progetti" with its title 76 px below the top, unless the page ends first.
async function checkOpening(browser, origin, viewport) {
  const context = await browser.newContext({ viewport, locale: 'it', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await visit(page, origin, '/', 'it');
    const still = async () => {
      for (let previous = -1, tries = 0; tries < 30; tries++) {
        const y = await page.evaluate(() => scrollY);
        if (y === previous) return;
        previous = y;
        await page.waitForTimeout(250);
      }
    };
    const size = viewport.width + ' × ' + viewport.height;
    await page.locator('#chi-sono > summary').click();
    await settled(page, '#chi-sono');
    await still();
    const about = await page.evaluate(() => {
      const box = document.querySelector('.about-carousel').getBoundingClientRect();
      const title = document.querySelector('#chi-sono').getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, title: title.top, fits: title.height <= innerHeight - 76, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 1, view: innerHeight };
    });
    assert.ok(about.top >= 63 && about.bottom <= about.view + 1, `${size}: "Su di me" shows its stop and the path (${Math.round(about.top)}–${Math.round(about.bottom)} px)`);
    await page.locator('#chi-sono > summary').click();
    await page.waitForFunction(() => !document.querySelector('#chi-sono').open);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('details.work > summary').click();
    await settled(page, 'details.work');
    await still();
    const work = await page.evaluate(() => ({ top: document.querySelector('details.work').getBoundingClientRect().top, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 1 }));
    assert.ok(Math.abs(work.top - offset) <= 2 || (work.end && work.top >= offset - 2), `${size}: "I miei progetti" stops at ${Math.round(work.top)} px`);
  } finally { await context.close(); }
}

async function checkNoScript(browser, origin, viewport) {
  const context = await browser.newContext({ viewport, javaScriptEnabled: false, locale: 'it' });
  try {
    const verify = await isolateNetwork(context, origin);
    const page = await context.newPage();
    await page.goto(origin);
    assert.equal(await page.locator('.site-nav a:visible').count(), headerLinks.length, 'Header links are visible without scripts');
    await page.locator('details.work > summary').click();
    assert.equal(await page.locator('.work-panel:visible').count(), panelIds.length, 'All panels readable without scripts');
    assert.equal(await page.locator('.work-tabs:visible, .picker-bar:visible').count(), 0);
    assert.equal(await page.locator('.picker-group:visible').count(), 5, 'Every category is listed without scripts');
    assert.equal(await page.locator('.picker-heading:visible').count(), 5);
    assert.equal(await page.locator('.card:visible').count(), await page.locator('.card').count());
    await page.locator('#chi-sono > summary').click();
    assert.equal(await page.locator('.deck-card:visible').count(), certificates.length);
    // Without scripts the stops stay in a column, each islet beside its words, and the path stays hidden.
    assert.equal(await page.locator('.about-row:visible').count(), 6, 'Every paragraph is readable without scripts');
    assert.equal(await page.locator('.about-nav:visible').count(), 0);
    const tops = await page.locator('.about-row').evaluateAll(rows => rows.map(row => row.getBoundingClientRect().top));
    assert.ok(tops.every((top, i) => !i || top > tops[i - 1]), 'The paragraphs follow one another down the page');
    verify();
  } finally { await context.close(); }
}

async function home(page, origin, lang) {
  const header = await page.locator('.site-header').evaluate(el => ({ position: getComputedStyle(el).position, height: el.getBoundingClientRect().height }));
  assert.deepEqual(header, { position: 'sticky', height: 64 }, 'The header bar is sticky and keeps its 64 px');
  assert.equal(await page.locator('.masthead, .register-row, .filter-chips, .register-tabs, .tavola').count(), 0);
  assert.deepEqual(await page.locator('.site-nav a').evaluateAll(links => links.map(a => a.getAttribute('href'))), headerLinks);
  for (const details of await page.locator('details.about, details.work').all()) assert.equal(await details.evaluate(el => el.open), false);
  // The places do not overlap one another, and each is at least a finger wide.
  const boxes = await page.locator('.place').evaluateAll(links => links.map(link => { const box = link.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom }; }));
  assert.equal(boxes.length, 4);
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) {
    assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, 'Two places of the island overlap');
  }
  await checkMenu(page);
  await checkTabs(page);
  await checkPickers(page);
  await page.locator('#chi-sono > summary').click();
  await settled(page, '#chi-sono');
  // The profile links live in the footer of every page.
  assert.equal(await page.locator('#chi-sono a[href="/research/"]').count(), 0);
  assert.equal(await page.locator('.site-footer a[href="/research/"]').count(), 1);
  // "Su di me" is a journey (29/12/2026): six stops on one path. A stop shows its words beside its islet (over
  // them on a phone) and the whole section fits the screen under the header, so nothing moves but the islets.
  const nav = page.locator('.about-nav');
  assert.ok(await nav.isVisible(), 'The path shows with the script');
  const stop = () => page.locator('.about-index').textContent();
  const reached = index => page.waitForFunction(i => document.querySelectorAll('.about-row')[i].classList.contains('on') && document.querySelectorAll('.about-row.on').length === 1, index, { timeout: 5000 });
  assert.equal(await stop(), '1', 'The journey starts from the first islet');
  const { width, height } = page.viewportSize();
  const places = new Set();
  for (let index = 0; index < 6; index++) {
    if (index) await nav.locator('.about-chapter').nth(index).click();
    await reached(index);
    await page.waitForTimeout(400);
    assert.equal(await stop(), String(index + 1), 'The counter follows the stops');
    assert.equal(await nav.locator('.about-chapter[aria-current="step"]').count(), 1);
    assert.equal(await nav.locator('.about-chapter').nth(index).getAttribute('aria-current'), 'step', 'The open chapter is the current one');
    const box = await page.evaluate(i => {
      const rect = node => { const { left, right, top, bottom } = node.getBoundingClientRect(); return { left, right, top, bottom }; };
      const row = document.querySelectorAll('.about-row')[i];
      return { all: rect(document.querySelector('.about-carousel')), nav: rect(document.querySelector('.about-nav')), text: rect(row.querySelector('.about-text')), islet: rect(row.querySelector('.islet')),
        man: rect(document.querySelector('.trip-walker')), wide: document.documentElement.scrollWidth, others: [...document.querySelectorAll('.about-row:not(.on) .about-text')].filter(node => getComputedStyle(node).visibility !== 'hidden' && Number(getComputedStyle(node).opacity) > 0).length };
    }, index);
    places.add(Math.round(box.nav.top - box.all.top));
    assert.equal(box.others, 0, 'One stop at a time');
    assert.ok(box.wide <= width, 'Nothing reaches past the page');
    assert.ok(box.text.bottom <= box.nav.top + 2 && box.text.left >= 0 && box.text.right <= width, `Stop ${index + 1}: its words stay over the path`);
    assert.ok(box.islet.left >= -2 && box.islet.left < width / (width >= 1100 ? 1 : 3) && box.islet.right <= width + 2, `Stop ${index + 1}: its islet is whole`);
    if (width >= 1100) assert.ok(box.islet.left >= box.text.left + 300, `Stop ${index + 1}: the islet is beside the words`);
    else assert.ok(box.islet.top < box.text.top, `Stop ${index + 1}: the islet is over the words`);
    assert.ok(box.man.left > box.islet.left && box.man.right < box.islet.right && box.man.bottom < box.islet.bottom, `Stop ${index + 1}: the little man stands on the islet`);
    if (height >= 640) assert.ok(box.all.bottom - box.all.top <= height - 64 + 1, `Stop ${index + 1}: the section takes ${Math.round(box.all.bottom - box.all.top)} px of ${height - 64}`);
  }
  assert.equal(places.size, 1, 'The path stays in the same place at every stop');
  // The arrow keys step while the focus is on the path; the next islet, in the distance, is a way on too.
  await nav.locator('.about-chapter').nth(2).click();
  await reached(2);
  await page.keyboard.press('ArrowLeft');
  await reached(1);
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-current')), 'step', 'The focus follows the open chapter');
  await page.keyboard.press('ArrowLeft');
  await reached(0);
  await page.waitForTimeout(400);
  await page.locator('.islet.next .islet-sign').click();
  await reached(1);
  // Once the page has loaded and gone idle, the certificate thumbnails have started loading.
  assert.ok(await page.locator('.deck-card img').evaluateAll(images => images.every(image => image.loading === 'eager')), 'Thumbnails warmed after load');
  await checkCertificates(page);
  await checkFragments(page, origin, lang);
  await checkLiveNexus(page, origin, lang);
}

// Research: four tiles of one size, each opening its own panel under the header; one panel at a time, closed
// by its link or by the browser's back, with the earlier addresses still working. It is all links and CSS,
// so it works without scripts too.
async function researchPage(page, origin, lang) {
  // The check of the menu ends with a click on the page, which may have opened a tile.
  await page.goto('about:blank');
  await visit(page, origin, '/research/', lang);
  const open = () => page.locator('.result-panel:visible').evaluateAll(panels => panels.map(panel => panel.id));
  const tiles = await page.locator('.result-tile').evaluateAll(items => items.map(item => item.getBoundingClientRect()).map(box => [Math.round(box.width), Math.round(box.height)]));
  assert.equal(tiles.length, research.papers.length + research.sequences.length);
  for (const [width, height] of tiles) assert.ok(Math.abs(width - tiles[0][0]) <= 1 && height >= 44, 'Every result has the same width');
  assert.deepEqual(await open(), [], 'The page opens on the tiles alone');
  const links = page.locator('.result-tile h2 a');
  const ids = await links.evaluateAll(items => items.map(item => item.hash.slice(1)));
  for (const [index, id] of ids.entries()) {
    // A click anywhere on the tile: here its picture.
    await page.locator('.result-tile').nth(index).scrollIntoViewIfNeeded();
    const box = await page.locator('.tile-scene').nth(index).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * .7);
    await page.waitForFunction(target => location.hash === '#' + target, id);
    assert.deepEqual(await open(), [id], 'One panel at a time');
    const { top, bottom } = await page.locator('#' + id + '-title').evaluate(node => { const { top, bottom } = node.getBoundingClientRect(); return { top, bottom }; });
    assert.ok(top >= 64 && bottom <= page.viewportSize().height, id + ': its title is in view under the header (' + Math.round(top) + ' px)');
    const drawing = await page.locator('#' + id + ' .panel-drawing').evaluate(node => { const { width, height } = node.firstElementChild.getBoundingClientRect(); return { width, height }; });
    assert.ok(drawing.width > 200 && drawing.height > 100, id + ': its figure is drawn');
    await page.locator('#' + id + ' .panel-close').click();
    assert.deepEqual(await open(), [], 'The link closes the panel');
    assert.ok(await page.locator('.result-tile').first().evaluate(node => node.getBoundingClientRect().top) >= 64, 'and goes back to the tiles');
  }
  await links.first().focus();
  await page.keyboard.press('Enter');
  assert.deepEqual(await open(), [ids[0]], 'The keyboard opens a result');
  await page.goBack();
  assert.deepEqual(await open(), [], 'Back closes it');
  for (const [hash, id] of [['#ringmin', 'paper-i'], ['#riproducibilita', 'paper-i'], ['#paper-ii', 'paper-ii']]) {
    await page.goto('about:blank'); // else only the fragment changes, with no new load
    await visit(page, origin, '/research/' + hash, lang);
    assert.deepEqual(await open(), [id], hash + ' opens its result');
  }
  const context = await page.context().browser().newContext({ viewport: page.viewportSize(), javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    const still = await context.newPage();
    await still.goto(origin + '/research/');
    await still.locator('.result-tile h2 a').nth(2).click();
    assert.deepEqual(await still.locator('.result-panel:visible').count(), 1, 'A result opens without scripts');
  } finally { await context.close(); }
}

async function guide(page) {
  const preview = page.locator('#preview-state');
  for (const state of ['hover', 'focus', 'selected', 'disabled', 'default']) {
    await preview.selectOption(state);
    const cta = page.locator('.primary-cta');
    if (state === 'hover') assert.equal(await cta.evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(241, 244, 245)');
    if (state === 'focus') assert.equal(await cta.evaluate(e => getComputedStyle(e).outlineWidth), '2px');
    if (state === 'selected') assert.equal(await page.locator('.site-nav a').first().getAttribute('data-preview'), 'selected');
    if (state === 'disabled') assert.equal(await cta.getAttribute('href'), null);
    if (state === 'default') assert.equal(await cta.getAttribute('href'), '/#progetti');
  }
  const trigger = page.locator('.deck-card').first();
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.ok(await active(trigger));
}

await withBrowser(async (browser, origin) => {
  for (const route of pages) for (const lang of langs) for (const viewport of viewports) {
    const context = await browser.newContext({ viewport, locale: lang, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      const verifyNetwork = await isolateNetwork(context, origin);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await visit(page, origin, route, lang);
      if (route !== '/') {
        const header = await page.locator('.site-header').evaluate(el => getComputedStyle(el).position);
        assert.equal(header, 'sticky', 'The same header bar on every page');
        const nav = await page.locator('.site-nav a').evaluateAll(links => links.map(a => a.getAttribute('href')));
        assert.deepEqual(nav, headerLinks.map(target => target.startsWith('/') ? target : '/' + target));
        // "Ricerca" and "Cosa uso" are marked current on their own page only.
        assert.deepEqual(await page.locator('.site-nav a[aria-current="page"]').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['/research/', '/uses/'].includes(route) ? [route] : []);
        await checkMenu(page);
      }
      assert.ok(await minTargets(page) >= 44);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.locator('.primary-cta:visible').count() <= 1);
      const other = lang === 'en' ? 'it' : 'en';
      await page.locator('button[data-lang="' + other + '"]').click();
      assert.equal(await page.locator('html').getAttribute('lang'), other);
      assert.equal(await page.evaluate(() => localStorage.getItem('nexus-language')), other);
      await page.locator('button[data-lang="' + lang + '"]').click();
      if (route === '/') {
        await home(page, origin, lang);
        if (lang === 'it') {
          await checkNoScript(browser, origin, viewport);
          await checkCarouselMotion(browser, origin, viewport);
          await checkOpening(browser, origin, viewport);
          if (viewport.width < 600) await checkOpening(browser, origin, { width: 390, height: 664 });
        }
      } else if (route === '/research/') await researchPage(page, origin, lang);
      else if (route === '/styleguide/') await guide(page);
      verifyNetwork();
      assert.deepEqual(errors, []);
      checks.push({ route, lang, width: viewport.width, targets: '>=44px', result: 'pass' });
      console.log(route, lang, viewport.width, 'passed');
    } finally { await context.close(); }
  }
});
checks.push(...await runReflow(pages, langs));
if (pages.includes('/')) checks.push(...await runOffline(langs));
await writeFile(join(out, 'interactions.json'), JSON.stringify(checks, null, 2) + '\n');
