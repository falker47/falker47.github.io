import { html, raw } from '../lib/html.mjs';
import { picture } from '../lib/media.mjs';
import { actionLink, label, localized } from './components.mjs';
import { icon } from './icons.mjs';

// Breadcrumb back to the projects inside the home, written as "← I miei progetti".
export function crumb({ t, copy }, { href = '/#progetti', key = 'backToProjects', text } = {}) {
  return html`<nav class="detail-crumbs" aria-label="${copy.it.detailBreadcrumb}" data-label="detailBreadcrumb"><a href="${href}"><span aria-hidden="true">←</span> ${text ?? label(t, key)}</a></nav>`;
}

export function action(t, href, key) {
  return actionLink(href, label(t, key), { className: 'detail-link' });
}

// Short facts beside the cover: a label and its value on one line each (three columns on a phone).
export function facts(t, rows) {
  return html`<dl class="facts">${raw(rows.map(([key, value]) =>
    html`<div><dt>${label(t, key)}</dt><dd>${value}</dd></div>`).join(''))}</dl>`;
}

export function projectFacts(t, { kind, stack, where }) {
  return facts(t, [['specKind', localized(kind)], ['specStack', stack.join(' · ')], ['specWhere', localized(where)]]);
}

const largest = media => Math.max(...media.variants.filter(variant => variant.width <= (media.nativeWidth ?? Infinity)).map(variant => variant.width));

// The cover takes 5 of 12 parts of the card from 600 px (the page's gutters, the card's padding and
// its gap come off first; the hint errs a little wide) and a thumbnail column of at most 136 px on a
// phone; it never grows past its largest rendition.
export const coverSizes = max => `(min-width: 600px) min(${max}px, calc((min(100vw, 1504px) - 144px) * 0.42)), 136px`;

export function cover(media, { sizes, fetchpriority = 'high' } = {}) {
  const max = largest(media);
  return html`<figure class="detail-cover" style="--image-max: ${max}px">${raw(picture(media, { sizes: sizes ?? coverSizes(max), fetchpriority }))}</figure>`;
}

/**
 * The top of a project page: the cover, a label, the title, a lead, the facts and the links, then
 * the longer texts as rows that open like the home's sections, so the first screen holds the page
 * from the header to the footer (08/12).
 */
export function detailPage(ctx, { kicker, media, altKey, spec, actions, body, back = {}, sizes, className = '' }) {
  const { route, copy, t } = ctx;
  const image = altKey ? { ...media, alt: { it: copy.it[altKey], en: copy.en[altKey] } } : media;
  return html`<main id="main" tabindex="-1" class="detail-page${className ? ' ' + className : ''}">
  ${raw(crumb(ctx, back))}
  <article class="detail-top" aria-labelledby="page-title">
    ${raw(cover(image, { sizes }))}
    <div class="detail-text"><p class="detail-kicker">${label(t, kicker)}</p>
      <h1 id="page-title">${label(t, route.headingKey ?? route.titleKey)}</h1>
      <p class="detail-lead">${label(t, route.descriptionKey)}</p>
      ${raw(spec)}
      ${actions.length ? raw(html`<div class="detail-links">${raw(actions.join(''))}</div>`) : ''}
    </div>
  </article>
  ${raw(body)}
</main>`;
}

/**
 * A secondary text as a row that opens: its title in the serif, an optional mono line of what it
 * holds, and the plus in a circle of the home's sections. Closed by default; a link to its id opens it.
 * The heading is a dictionary key or rendered markup.
 */
export function section(t, heading, content, id, teaser = '') {
  return html`<details class="disclosure detail-fold" id="${id}"><summary><h2 id="${id}-title">${typeof heading === 'string' ? label(t, heading) : heading}</h2>${teaser ? raw(html`<span class="fold-teaser">${raw(teaser)}</span>`) : ''}</summary>
    <div class="detail-fold-body">${raw(content)}</div>
  </details>`;
}

export const folds = items => html`<div class="detail-folds">${raw(items.join('\n'))}</div>`;

export { icon };
