import uses from '../../data/uses.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { responsiveAttributes } from '../lib/media.mjs';
import { label } from '../partials/components.mjs';
import { detailPage, facts, folds, section, tallDesktop } from '../partials/detail-page.mjs';
import { icon } from '../partials/icons.mjs';

const variants = [480, 960, 1440].map(width => ({
  src: `/assets/images/uses-${width}.webp`, width, height: width * 9 / 16,
}));
const cover = { ...variants[0], variants };

const picks = uses.items;

export const page = {
  path: '/uses/', titleKey: 'usesPageTitle', descriptionKey: 'usesPageLead', image: variants.at(-1).src, render,
};

function recommendation(t, item) {
  // The product beside its text, cut from the cover illustration (decorative: the name follows). A tall
  // desktop screen shows a wider crop above the text: the largest pictures of its first screen, so none
  // waits for the scroll.
  const { image, wide } = item;
  const { width, height } = wide.at(-1);
  return html`<li class="detail-pick"><picture class="pick-media"><source media="${tallDesktop}"${raw(responsiveAttributes({ variants: wide }, 'calc((min(100vw, 1504px) - 168px) / 4)'))} width="${width}" height="${height}"><img class="pick-photo" src="${image.src}" width="${image.width}" height="${image.height}" alt="" loading="eager" decoding="async"></picture>
    <div class="pick-text"><p class="detail-meta">${icon(item.glyph)} ${label(t, item.category)}</p>
    <h3 id="${item.title}-name">${label(t, item.title)}</h3><p>${label(t, item.text)}</p>
    <a href="${item.url}" rel="sponsored noopener" aria-labelledby="${item.title}-cta ${item.title}-name">
      <span id="${item.title}-cta">${label(t, 'usesAmazon')}</span> <span aria-hidden="true">↗</span></a>
    <small>${label(t, 'usesPaidLink')}</small></div>
  </li>`;
}

export function render(ctx) {
  const { t } = ctx;
  // A slim top (the cover as a thumbnail, the facts in a row), then the four picks two by two, the
  // Amazon statement always in view and the editorial criterion as a row that opens.
  return detailPage(ctx, {
    className: 'detail-uses', kicker: 'usesPageKicker', media: cover, altKey: 'usesImageAlt',
    back: { href: '/', text: 'Home' }, sizes: '(min-width: 600px) 160px, 136px',
    spec: facts(t, [
      ['specKind', label(t, 'usesSpecKind')], ['usesSpecCount', String(picks.length)], ['specWhere', label(t, 'usesSpecWhere')],
    ]),
    actions: [],
    body: html`<section class="uses-picks" id="consigli" aria-labelledby="consigli-title"><h2 id="consigli-title" class="sr-only">${label(t, 'usesPicksTitle')}</h2>
    <ul class="detail-list detail-picks">${raw(picks.map(item => recommendation(t, item)).join('\n'))}</ul></section>
  <section class="uses-note" id="affiliazione" aria-labelledby="affiliazione-title"><h2 id="affiliazione-title">${label(t, 'usesDisclosureTitle')}</h2> <p>${label(t, 'usesDisclosure')}</p></section>`
      + folds([section(t, 'usesEditorialTitle', html`<p>${label(t, 'usesEditorialText')}</p>`, 'criterio')]),
  });
}
