import assert from 'node:assert/strict';
import { runOffline, runReflow } from './shared-a11y.mjs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { options, viewports, visit, withBrowser, switchLanguage } from './browser.mjs';
import { address } from '../../src/lib/language.mjs';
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
// A small key may take a finger past its edges: its ::after, wider than the key, is part of the target.
const minTargets = page => page.locator(controls).evaluateAll(nodes => Math.min(...nodes.map(el => {
  const more = getComputedStyle(el, '::after'), past = side => more.position === 'absolute' ? Math.max(0, -parseFloat(more[side]) || 0) : 0;
  return el.getBoundingClientRect().height + past('top') + past('bottom');
})));
const panelIds = ['software', 'modding', 'research', 'teaching'];
const headerLinks = ['#progetti', '/research/', '#chi-sono', '/uses/'];
// A section stops under the 64 px header, with up to 12 px of air above it when the screen has them.
const offset = [64, 76];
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

// Every count in the three panels is the same key: one height, radius and number size. It holds the object of its
// category, or the mark of its platform; a key that opens a page ends with its arrow. The first panel sets the measure.
let tileMeasure;
async function checkTiles(scope, name) {
  await scope.locator('.results-row .result-thing').evaluateAll(images => Promise.all(images.map(image => image.decode())));
  const tiles = await scope.locator('.results-row .result:visible').evaluateAll(nodes => nodes.map(node => {
    const style = getComputedStyle(node), key = node.getBoundingClientRect(), glyph = node.firstElementChild, box = glyph.getBoundingClientRect();
    const words = node.querySelector('.result-body').getBoundingClientRect();
    return {
      measure: [key.height, style.borderTopLeftRadius, getComputedStyle(node.querySelector('.result-value')).fontSize].join(' '),
      glyph: glyph.matches('img.result-thing, svg.brand') && box.width >= 20 && box.height >= 20,
      // The open one comes out of its key at the top and, on a phone, a little on the left, never towards the words.
      stands: box.left >= key.left - (node.getAttribute('aria-pressed') === 'true' ? 6 : 1) && box.right <= words.left - 4 && box.bottom <= key.bottom + 1,
      whole: words.left >= key.left && words.right <= key.right && words.bottom <= key.bottom && node.scrollWidth <= node.clientWidth + 1,
      link: node.matches('a'), arrow: node.lastElementChild.matches('.result-arrow'),
    };
  }));
  assert.ok(tiles.length, name + ' has count tiles');
  tileMeasure ??= tiles[0].measure;
  for (const tile of tiles) {
    assert.equal(tile.measure, tileMeasure, name + ' tiles share one size');
    assert.ok(tile.glyph, name + ' tiles open with their object or mark');
    assert.ok(tile.stands, name + ': the object stands on its key');
    assert.ok(tile.whole, name + ': the words are whole on their key');
    assert.equal(tile.arrow, tile.link, name + ' only linked tiles end with an arrow');
  }
  assert.ok(Number.parseFloat(tileMeasure) >= 44, 'Tiles are 44 px targets');
}

// The keys at the foot of a card, one to three in one row across its words: the first takes the room there is and shows
// its whole name, each other one is a small square with the mark of its platform, named for screen readers.
async function checkCardButtons(scope, name) {
  const cards = await scope.locator('.card-links').evaluateAll(nodes => nodes.map(row => {
    const strip = row.getBoundingClientRect(), body = row.parentElement, inner = body.getBoundingClientRect(), pad = getComputedStyle(body);
    const links = [...row.children].map(link => {
      const box = link.getBoundingClientRect();
      return { top: Math.round(box.top), left: box.left, right: box.right, width: box.width, height: box.height, whole: link.scrollWidth <= link.clientWidth + 1,
        named: link.textContent.trim().length > 2, shown: [...link.childNodes].some(node => !node.matches?.('.sr-only, svg') && node.textContent.trim() !== ''),
        brand: link.hasAttribute('data-brand'), first: link.firstElementChild?.matches('svg.brand') ?? false, last: link.lastElementChild?.matches('svg.icon') ?? false };
    });
    return { title: row.closest('.card').querySelector('h4').textContent.trim(), edges: [strip.left, strip.right],
      gaps: [strip.left - inner.left - parseFloat(pad.paddingLeft), inner.right - parseFloat(pad.paddingRight) - strip.right], links };
  }));
  assert.ok(cards.length, name + ' has cards');
  for (const { title, edges, gaps, links } of cards) {
    const label = name + ' · ' + title;
    assert.ok(links.length >= 1 && links.length <= 3, label + ': one to three buttons');
    assert.ok(gaps.every(gap => Math.abs(gap) < 1), label + ': the keys are as wide as the words');
    assert.ok(links.every(link => link.top === links[0].top), label + ': one row');
    assert.ok(Math.abs(links[0].left - edges[0]) < 1 && Math.abs(links.at(-1).right - edges[1]) < 1, label + ': the row is full');
    for (const [index, link] of links.entries()) {
      assert.ok(link.height >= 44, label + ': 44 px target');
      assert.ok(link.whole && link.named, label + ': whole label');
      assert.equal(link.shown, index === 0, label + ': the first key shows its name, the others their mark');
      if (index) assert.ok(link.width >= 43.5 && link.width <= 48.5 && link.first, label + ': small square keys');
      else assert.ok(link.brand ? link.first && !link.last : link.last && !link.first, label + ': the mark leads, the arrow ends');
    }
  }
}

// Each arrow shows only while there are cards out of view on its side (phones scroll by touch, without arrows).
async function railFollows(page, picker, name, scrolling) {
  await page.waitForFunction(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))));
  const [before, after] = await picker.locator('.rail-track:visible').evaluate(node => [node.scrollLeft > 2, node.scrollLeft < node.scrollWidth - node.clientWidth - 2]);
  if (scrolling !== undefined) assert.equal(before || after, scrolling, name + ' rail scrolls');
  if (page.viewportSize().width < 600) return;
  assert.deepEqual(await picker.locator('.rail-step').evaluateAll(nodes => nodes.filter(node => node.offsetParent).map(node => getComputedStyle(node).visibility === 'visible')), before || after ? [before, after] : [], name + ' arrows');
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
    // The pressed key has a lit face, on a side in the accent of its place; the others share the plain one.
    const [pressed, ...others] = await toggles.evaluateAll(nodes => nodes.map(node => { const { backgroundColor, boxShadow } = getComputedStyle(node); return { face: backgroundColor, side: boxShadow }; }));
    const accent = await picker.evaluate(node => {
      const probe = node.appendChild(document.createElement('i'));
      probe.style.color = 'var(--blue)';
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    });
    assert.ok(pressed.side.startsWith(accent), panel + ' pressed key stands on the accent of its place');
    assert.ok(others.every(key => key.face === others[0].face && key.face !== pressed.face && !key.side.startsWith(accent)), panel + ' other keys are plain');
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
        // The narrowest cards: four in the row just past 1000 px.
        await page.setViewportSize({ width: 1000, height: size.height });
        await checkCardButtons(picker.locator('.picker-group:visible'), 'app at 1000 px');
        await page.setViewportSize(size);
        await railFollows(page, picker, 'app');
      }
      // A project with its own page shows "Scheda" on its cover, which opens that page; any other cover does what the
      // first key does.
      await picker.locator('.picker-toggle[data-group="app"]').click();
      const covers = await picker.locator('.picker-group:visible .card').evaluateAll(cards => cards.map(card => {
        const cover = card.querySelector('.card-cover').getBoundingClientRect();
        card.scrollIntoView({ block: 'center', inline: 'nearest' });
        const box = card.querySelector('.card-cover').getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('a');
        const chip = card.querySelector('.cover-chip')?.getBoundingClientRect();
        return { page: card.querySelector('h4 a')?.getAttribute('href') ?? null, first: card.querySelector('.card-links a').getAttribute('href'), hit: hit ? hit.getAttribute('href') : null,
          chip: chip ? chip.top >= box.top && chip.right <= box.right + 1 && chip.bottom <= box.bottom && cover.width > 0 : null };
      }));
      for (const cover of covers) {
        assert.equal(cover.hit, cover.page ?? cover.first, 'The cover opens ' + (cover.page ?? cover.first));
        assert.equal(cover.chip, cover.page ? true : null, 'The "Scheda" label sits on the cover of ' + cover.page);
      }
    }
  }
  // Research (V5): the counts of papers and OEIS contributions are the same tiles; the papers and the OEIS contributions are project cards in a rail,
  // side by side on a phone like the other tabs, ending with the same buttons.
  await page.locator('#tab-research').click();
  await checkTiles(page.locator('#panel-research'), 'research');
  await checkCardButtons(page.locator('#panel-research .rail-papers'), 'research');
  const papers = await page.locator('#panel-research .rail-papers .card').evaluateAll(cards => cards.map(card => card.getBoundingClientRect()).map(box => ({ top: box.top, width: box.width })));
  assert.equal(papers.length, research.papers.length + research.sequences.length);
  assert.ok(papers.every(card => Math.abs(card.top - papers[0].top) < 1), 'The papers sit side by side');
  const row = await page.locator('#panel-research .rail-track').evaluate(node => node.clientWidth);
  if (page.viewportSize().width < 600) assert.ok(papers[0].width / row <= .8 && papers[0].width / row > .7, 'phone paper card ' + papers[0].width / row);
  else if (page.viewportSize().width >= 1000) assert.ok(Math.abs(papers[0].width - (row - 48) / (papers.length > 4 ? 4.2 : 4)) < 2, 'paper card width ' + papers[0].width);
  await railFollows(page, page.locator('#panel-research'), 'research');
  // Lessons: the ratings of the two portals sit side by side, on a phone too, above the students' reviews.
  await page.locator('#tab-teaching').click();
  const portals = await page.locator('#panel-teaching .rating-head .result').evaluateAll(cards => cards.map(card => ({ top: card.getBoundingClientRect().top, whole: card.scrollWidth <= card.clientWidth + 1 })));
  assert.ok(portals.length === 2 && Math.abs(portals[0].top - portals[1].top) < 1, 'The two portals sit side by side');
  assert.ok(portals.every(card => card.whole), 'Their words are whole');
  // The reviews, four at a time, one under the other on a phone, else two by two: every fourth starts a page, with a dot of its own.
  const praise = page.locator('#panel-teaching .rail-praise');
  assert.equal(await praise.locator('li').count(), tutoring.reviews.length, 'Every review is in the tab');
  const pages = await praise.evaluate(node => {
    const track = node.querySelector('.rail-track'), box = track.getBoundingClientRect(), dots = node.querySelectorAll('.reviews-bar i');
    const seen = [...track.children].filter(item => { const { left, right } = item.getBoundingClientRect(); return left >= box.left - 1 && right <= box.right + 1; });
    return { seen: seen.length, rows: new Set(seen.map(item => Math.round(item.getBoundingClientRect().top))).size, dots: dots.length, all: Math.round(track.scrollWidth / track.clientWidth), whole: [...track.querySelectorAll('blockquote')].every(quote => { const bubble = quote.getBoundingClientRect(), words = quote.firstElementChild.getBoundingClientRect(); return words.top >= bubble.top && words.bottom <= bubble.bottom; }) };
  });
  assert.deepEqual(pages, { seen: 4, rows: page.viewportSize().width < 600 ? 4 : 2, dots: Math.ceil(tutoring.reviews.length / 4), all: Math.ceil(tutoring.reviews.length / 4), whole: true }, 'The reviews stand four at a time');
  // The quotation mark is inside the bubble, on the first line of the words, and the logo comes before the name.
  assert.deepEqual(await praise.locator('li').evaluateAll(items => items.map(item => {
    const words = item.querySelector('blockquote p'), mark = getComputedStyle(words, '::before'), name = item.querySelector('strong').getBoundingClientRect();
    return parseFloat(mark.left) >= 0 && parseFloat(mark.top) >= 0 && item.querySelector('.review-by img').getBoundingClientRect().right < name.left && Math.abs(name.left - words.getBoundingClientRect().left - parseFloat(getComputedStyle(words).paddingLeft)) < 1;
  }).filter(ok => !ok).length), 0, 'Quotation mark and logo at the left, words and name on one line');
  // Their arrows are small keys (30/12/2026) with a target of 48 px around them.
  if (page.viewportSize().width >= 600) assert.deepEqual(await praise.locator('.rail-step').last().evaluate(node => {
    const { width, height } = node.getBoundingClientRect(), target = getComputedStyle(node, '::after');
    return [width, height, parseFloat(target.width), parseFloat(target.height)];
  }), [34, 30, 48, 48], 'The arrows of the reviews');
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
    // The target stops there, unless the page ends first.
    await page.waitForFunction(({ query, offset }) => {
      const y = document.querySelector(query).getBoundingClientRect().top;
      const end = scrollY >= document.documentElement.scrollHeight - innerHeight - 1;
      return y >= offset[0] - 2 && (y <= offset[1] + 2 || (end && y < innerHeight));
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
    assert.equal(new URL(page.url()).pathname, address('/', lang), 'The language stays in the address');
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
    await switchLanguage(page, language);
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
    await switchLanguage(page, 'en');
    state = await toggle();
    assert.ok(state.open && (state.end === null || Math.abs(state.end - state.final) <= 1), `After a language switch the opening ends at ${state.end} px and settles at ${state.final} px`);
  } finally { await context.close(); }
}

// The reviews of the lessons go on by themselves, four at a time, while nobody is on them; an arrow stops them for good.
async function checkReviewsMotion(browser, origin, viewport) {
  const context = await browser.newContext({ viewport, locale: 'it', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await visit(page, origin, '/#panel-teaching', 'it');
    const rail = page.locator('.rail-praise');
    await rail.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await page.mouse.move(2, 2);
    const at = () => rail.locator('.rail-track').evaluate(track => Math.round(track.scrollLeft / track.clientWidth));
    const dot = () => rail.locator('.reviews-bar i').evaluateAll(dots => dots.findIndex(item => item.classList.contains('on')));
    assert.equal(await at(), 0, 'The reviews start from the first four');
    await page.waitForTimeout(11500);
    assert.deepEqual([await at(), await dot()], [1, 1], 'After ten seconds come the next four');
    const next = rail.locator('.rail-step[data-step="1"]');
    const { key, space } = await rail.evaluate(node => {
      const [first, second] = [...node.querySelectorAll('blockquote')].slice(0, 2).map(quote => quote.getBoundingClientRect());
      return { key: node.querySelector('.rail-step[data-step="1"]').getBoundingClientRect().height, space: second.top - first.bottom };
    });
    assert.ok(key > space * .6 && key < space, 'The arrow is a little lower than the space between two reviews: ' + key + ' of ' + space);
    await next.click();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(11500);
    assert.deepEqual([await at(), await dot()], [2, 2], 'After an arrow they stay where the reader left them');
  } finally { await context.close(); }
}

// From the keyboard (31/12/2026): Tab reaches the reviews, they wait while the focus is on them, wherever the mouse goes, and the
// arrow keys turn four at a time and stop them for good.
async function checkReviewsKeys(browser, origin, viewport) {
  const context = await browser.newContext({ viewport, locale: 'it', reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    const page = await context.newPage();
    await visit(page, origin, '/#panel-teaching', 'it');
    const track = page.locator('.rail-praise .rail-track');
    // A page is as wide as the list and the space after it.
    const at = () => track.evaluate(node => Math.round(node.scrollLeft / (node.clientWidth + parseFloat(getComputedStyle(node).columnGap)) * 100) / 100);
    const turned = async (key, to) => {
      await page.keyboard.press(key);
      await page.waitForFunction(to => { const node = document.querySelector('.rail-praise .rail-track'); return Math.abs(node.scrollLeft / (node.clientWidth + parseFloat(getComputedStyle(node).columnGap)) - to) < .005; }, to, { timeout: 3000 })
        .catch(async () => assert.fail(key + ' brings the reviews to ' + await at() + ' instead of ' + to));
    };
    await page.locator('#panel-teaching .primary-cta').focus();
    await page.keyboard.press('Tab');
    assert.ok(await track.evaluate(node => node === document.activeElement && node.tabIndex === 0), 'Tab goes from the button of the lessons to the reviews');
    const ring = await track.evaluate(node => { const style = getComputedStyle(node); return [style.outlineStyle, parseFloat(style.outlineWidth)]; });
    assert.ok(ring[0] === 'solid' && ring[1] >= 2, 'The focus on the reviews can be seen: ' + ring);
    await track.hover();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(11500);
    assert.equal(await at(), 0, 'The reviews wait while the focus is on them');
    await turned('ArrowRight', 1);
    await turned('ArrowLeft', 0);
    await turned('ArrowRight', 1);
    await track.evaluate(node => node.blur());
    await page.waitForTimeout(11500);
    assert.equal(await at(), 1, 'After an arrow key they stay where the reader left them');
  } finally { await context.close(); }
}

// A section opened from its title row comes into view once its opening animation has ended: "Su di
// me" with its title, its whole journey and the path, "I miei progetti" with its title at the top, unless the page ends first.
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
      return { top: box.top, bottom: box.bottom, title: title.top, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 1, view: innerHeight };
    });
    assert.ok(about.top >= 63 && about.bottom <= about.view + 1, `${size}: "Su di me" shows its stop and the path (${Math.round(about.top)}–${Math.round(about.bottom)} px)`);
    await page.locator('#chi-sono > summary').click();
    await page.waitForFunction(() => !document.querySelector('#chi-sono').open);
    await page.evaluate(() => scrollTo(0, 0));
    await page.locator('details.work > summary').click();
    await settled(page, 'details.work');
    await still();
    const work = await page.evaluate(() => ({ top: document.querySelector('details.work').getBoundingClientRect().top, end: scrollY >= document.documentElement.scrollHeight - innerHeight - 1 }));
    assert.ok(work.top >= offset[0] - 2 && (work.top <= offset[1] + 2 || work.end), `${size}: "I miei progetti" stops at ${Math.round(work.top)} px`);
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
  assert.deepEqual(await page.locator('.site-nav a').evaluateAll(links => links.map(a => a.getAttribute('href'))), headerLinks.map(target => target.startsWith('/') ? address(target, lang) : target));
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
  assert.equal(await page.locator('#chi-sono a[href="' + address('/research/', lang) + '"]').count(), 0);
  assert.equal(await page.locator('.site-footer a[href="' + address('/research/', lang) + '"]').count(), 1);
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

// Research: the tiles fill their rows, each opening its own panel in place of them; one panel at a time, whole on the
// screen, closed by its link or by the browser's back, with the earlier addresses still working. It is all links and
// CSS, so it works without scripts too; with scripts the tile grows into its panel and, on a phone, three names turn its parts.
async function researchPage(page, origin, lang) {
  // The check of the menu ends with a click on the page, which may have opened a tile.
  await page.goto('about:blank');
  await visit(page, origin, '/research/', lang);
  const open = () => page.locator('.result-panel:visible').evaluateAll(panels => panels.map(panel => panel.id));
  // From 1200 px the title of the page takes the first place of the board, as wide as a tile.
  const board = page.viewportSize().width >= 1200;
  const tiles = await page.locator(board ? '.research-top, .result-tile' : '.result-tile').evaluateAll(items => items.map(item => item.getBoundingClientRect()).map(box => ({ top: Math.round(box.top), left: box.left, right: box.right, height: box.height })));
  assert.equal(tiles.length, research.papers.length + research.sequences.length + board);
  const lines = [...Map.groupBy(tiles, tile => tile.top).values()];
  for (const line of lines) {
    assert.ok(Math.abs(line[0].left - lines[0][0].left) <= 1 && Math.abs(line.at(-1).right - lines[0].at(-1).right) <= 1, 'Every row of results is full');
    for (const tile of line) assert.ok(Math.abs(tile.right - tile.left - line[0].right + line[0].left) <= 1 && tile.height >= 44, 'The results of a row have the same width');
  }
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
    assert.equal(await page.locator('.result-tiles').isVisible(), false, 'The panel takes the place of the tiles');
    assert.equal(await active(page.locator('#' + id + '-title')), true, id + ': the focus is on its title');
    await resultParts(page, id);
    await page.locator('#' + id + ' .panel-close').click();
    assert.deepEqual(await open(), [], 'The link closes the panel');
    assert.equal(await active(links.nth(index)), true, 'and the focus goes back to its tile');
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
    assert.equal(await page.locator('.result-tiles').isVisible(), false, hash + ': in place of the tiles');
    await page.locator('#' + id + ' .panel-close').click();
    assert.equal(await active(page.locator('.result-tile a[href="#' + id + '"]')), true, hash + ': and closes on its tile');
  }
  const context = await page.context().browser().newContext({ viewport: page.viewportSize(), javaScriptEnabled: false, serviceWorkers: 'block' });
  try {
    const still = await context.newPage();
    await still.goto(origin + '/research/');
    await still.locator('.result-tile h2 a').nth(2).click();
    assert.deepEqual(await still.locator('.result-panel:visible').count(), 1, 'A result opens without scripts');
    assert.equal(await still.locator('.result-panel:visible .panel-page > p:visible').count(), 4, 'with all its texts');
  } finally { await context.close(); }
}

// With motion the card, its title and its picture travel to the panel and back; a second click on the way does no harm.
async function checkResultMotion(browser, origin, viewport) {
  const moving = await browser.newContext({ viewport, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  try {
    const live = await moving.newPage(), errors = [];
    live.on('pageerror', error => errors.push(error.message));
    await live.goto(origin + '/research/');
    await live.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      window.flights = [];
      document.startViewTransition = change => {
        const flight = start(change);
        window.flights.push(flight.ready.then(() => [...new Set(document.getAnimations().map(item => item.effect.pseudoElement).filter(name => name?.startsWith('::view-transition-group(')))].sort()));
        return flight;
      };
    });
    const travellers = ['result', 'result-scene', 'result-title', 'root'].map(name => '::view-transition-group(' + name + ')').sort();
    for (const [step, selector, count] of [[0, '.result-tile h2 a', 1], [1, '.result-panel:visible .panel-close', 0]]) {
      await live.locator(selector).first().click({ clickCount: 2, delay: 20 });
      await live.waitForFunction(count => document.querySelectorAll('.result-panel:is(:target, :has(:target))').length === count, count);
      assert.deepEqual(await live.evaluate(step => window.flights[step], step), travellers, 'What travels');
      await live.waitForFunction(() => !document.getAnimations().some(item => item.effect.pseudoElement?.startsWith('::view-transition')));
      assert.equal(await live.locator('.result-panel:visible').count(), count);
    }
    assert.deepEqual(errors, [], 'The movement raises no error');
  } finally { await moving.close(); }
}

// The three parts of an open result: all in view with the figure from 600 px, without a menu (30/12/2026); on a phone
// one at a time, brought in by its name. The keys always stay; everything is whole on the screen.
async function resultParts(page, id) {
  const panel = page.locator('#' + id), names = panel.locator('.panel-nav button'), paged = await names.first().isVisible();
  assert.equal(await names.count(), 3);
  assert.equal(paged, page.viewportSize().width < 600, id + ': the menu of its parts is for the phone');
  const check = async (texts, figure) => {
    const seen = await panel.evaluate(node => {
      const box = node.getBoundingClientRect(), inside = item => { const { left, right, top, bottom } = item.getBoundingClientRect(); return left >= box.left && right <= box.right && top >= box.top && bottom <= box.bottom && bottom <= innerHeight; };
      const keys = [...node.querySelectorAll('.detail-link')];
      return {
        texts: [...node.querySelectorAll('.panel-page > p:first-child')].map(inside), figure: inside(node.querySelector('.panel-drawing')),
        keys: keys.every(inside), named: keys.every(item => item.textContent.trim().length > 2),
        rows: new Set([...node.querySelectorAll('.detail-links > a')].map(item => item.getBoundingClientRect()).map(({ top, bottom }) => Math.round((top + bottom) / 2))).size,
      };
    });
    assert.deepEqual(seen, { texts, figure, keys: true, named: true, rows: 1 }, id + ': its texts and its figure are whole, its keys in view in one row');
  };
  if (!paged) return check([true, true, true], true);
  for (const index of [1, 2, 0]) {
    await names.nth(index).click();
    await page.waitForFunction(([id, index]) => document.querySelectorAll('#' + id + ' .panel-nav button')[index].hasAttribute('aria-current'), [id, index]);
    await check([0, 1, 2].map(item => item === index), index === 0);
  }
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
        assert.deepEqual(nav, headerLinks.map(target => address(target.startsWith('/') ? target : '/' + target, lang)));
        // "Ricerca" and "Cosa uso" are marked current on their own page only.
        assert.deepEqual(await page.locator('.site-nav a[aria-current="page"]').evaluateAll(links => links.map(a => a.getAttribute('href'))), ['/research/', '/uses/'].includes(route) ? [address(route, lang)] : []);
        await checkMenu(page);
      }
      assert.ok(await minTargets(page) >= 44);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.locator('.primary-cta:visible').count() <= 1);
      const other = lang === 'en' ? 'it' : 'en';
      await switchLanguage(page, other);
      assert.equal(await page.evaluate(() => localStorage.getItem('nexus-language')), other);
      await switchLanguage(page, lang);
      if (route === '/') {
        await home(page, origin, lang);
        if (lang === 'it') {
          await checkNoScript(browser, origin, viewport);
          await checkCarouselMotion(browser, origin, viewport);
          await checkOpening(browser, origin, viewport);
          await Promise.all([checkReviewsKeys(browser, origin, viewport), viewport.width >= 600 && checkReviewsMotion(browser, origin, viewport)]);
          if (viewport.width < 600) await checkOpening(browser, origin, { width: 390, height: 664 });
        }
      } else if (route === '/research/') {
        await researchPage(page, origin, lang);
        if (lang === 'it') await checkResultMotion(browser, origin, viewport);
      }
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
