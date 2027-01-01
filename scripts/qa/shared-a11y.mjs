import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { formatStats } from '../nexus-downloads.mjs';
import { snapshotUrl } from '../budgets.mjs';
import { visit, withBrowser, switchLanguage } from './browser.mjs';
import { isolateNetwork } from './network.mjs';

export async function runReflow(pages, langs) {
  const results = [];
  await withBrowser(async (browser, origin) => {
    for (const route of pages) for (const lang of langs) for (const [width, height, scale] of [[320, 844, 1], [720, 450, 2]]) {
      // At 200% a 1440×900 window has a 720×450 CSS viewport and a doubled pixel ratio.
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
      try {
        const verify = await isolateNetwork(page.context(), origin);
        await visit(page, origin, route, lang);
        await page.keyboard.press('Tab');
        assert.ok(await page.locator('.skip').evaluate(el => el === document.activeElement && getComputedStyle(el).outlineStyle !== 'none'));
        await page.keyboard.press('Enter');
        assert.equal(await page.locator(':focus').getAttribute('id'), 'main');
        // Open the home disclosures so their tabs and links are measured too.
        await page.evaluate(() => document.querySelectorAll('details.about, details.work').forEach(details => { details.open = true; }));
        const tabs = await page.getByRole('tab').all();
        // On the home every stop of "Su di me" too: what waits on a distant islet is inert until its stop opens.
        const stops = await page.locator('.about-chapter').all();
        for (const control of tabs.length ? [...tabs, ...stops] : [null]) {
          if (control) await control.click();
          if (tabs.includes(control)) assert.equal(await control.getAttribute('aria-selected'), 'true');
          const problems = await page.evaluate(() => {
            const small = [...document.querySelectorAll('a[href],button,summary,select')].filter(el => {
              // In the ring of the certificates the card in front is the target; the others only turn with it. The island
              // of the home at the end of the way is one from the last stop.
              if (el.closest('[inert], .deck-ring li:not([data-front]), .islet-home:not(.next)') || getComputedStyle(el).visibility === 'hidden') return false;
              // A small key may take a finger past its edges: its ::after, wider than the key, is part of the target.
              const { width, height } = el.getBoundingClientRect(), more = getComputedStyle(el, '::after');
              const past = (...sides) => more.position === 'absolute' ? sides.reduce((sum, side) => sum + Math.max(0, -parseFloat(more[side]) || 0), 0) : 0;
              return height > 0 && (width + past('left', 'right') < 44 || height + past('top', 'bottom') < 44);
            }).map(el => el.textContent.trim().slice(0, 30));
            return { small, overflow: document.documentElement.scrollWidth > innerWidth,
              running: document.getAnimations().filter(a => a.playState === 'running').length };
          });
          assert.deepEqual(problems, { small: [], overflow: false, running: 0 }, route + ' ' + lang + ' ' + width + ' ' + JSON.stringify(problems));
        }
        // Where the cards are narrowest their keys still fit the row.
        if (tabs.length && scale === 1) for (const narrow of [320, 600, 1000]) {
          await page.setViewportSize({ width: narrow, height });
          for (const tab of tabs) {
            await tab.click();
            const spilled = await page.locator('.card-links').evaluateAll(rows => rows.filter(row => row.scrollWidth > row.clientWidth).map(row => row.closest('.card').querySelector('h4').textContent.trim()));
            assert.deepEqual(spilled, [], route + ' ' + lang + ' ' + narrow + ': the keys of a card fit their row');
          }
        }
        verify();
        results.push({ route, lang, width, height, deviceScaleFactor: scale, skip: 'focused main', targets: '44×44', reducedMotion: 'no running animations', result: 'pass' });
      } finally { await page.close(); }
    }
  });
  return results;
}

export async function runOffline(langs) {
  const snapshot = JSON.parse(await readFile(new URL('../../data/nexus-downloads.json', import.meta.url)));
  const results = [];
  await withBrowser(async (browser, origin) => {
    for (const offline of [true, false]) for (const lang of langs) {
      const context = await browser.newContext({ offline, locale: lang, serviceWorkers: 'block' });
      const errors = [], consoleErrors = [];
      let snapshotAttempts = 0;
      try {
        // Supply the local document/assets like cached responses even when Chromium is offline.
        await context.route('**/*', async route => {
          const url = route.request().url();
          if (url === snapshotUrl) { snapshotAttempts++; return route.abort('internetdisconnected'); }
          assert.equal(new URL(url).origin, origin);
          return route.fulfill({ response: await context.request.get(url) });
        });
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
        await visit(page, origin, '/', lang);
        for (const language of [lang, lang === 'en' ? 'it' : 'en']) {
          await switchLanguage(page, language);
          assert.equal(await page.locator('[data-i18n="moddingNumber"]').first().textContent(), formatStats(snapshot.uniqueModDownloads, language).counter);
        }
        assert.deepEqual(errors, []);
        if (offline) assert.deepEqual(consoleErrors, []);
        // One for each edition opened: the other language is another page.
        assert.equal(snapshotAttempts, offline ? 0 : 2);
        results.push({ route: '/', lang, offline, snapshotAttempts, uncaughtErrors: errors, fallback: 'localized committed snapshot', result: 'pass' });
      } finally { await context.close(); }
    }
  });
  return results;
}
