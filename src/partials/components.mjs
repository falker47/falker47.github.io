import { html, raw } from '../lib/html.mjs';
import { img } from '../lib/media.mjs';
import { brand, brandFor, icon } from './icons.mjs';

export const label = (t, key) => raw(html`<span data-i18n="${key}">${t(key)}</span>`);
// The kind of an OEIS contribution, with the encyclopedia's name written out after its acronym (in a tile of the
// research page the name stands in the lead above, so `brief` leaves it out).
export const oeisKind = (t, brief) => raw(html`${label(t, 'oeisKind')}${brief ? '' : raw(html` <span class="oeis-name" lang="en">(On-Line Encyclopedia of Integer Sequences)</span>`)}`);
// A project opens in a tab of its own, so the site stays open behind it. layout.mjs adds the same to
// every link that leaves the site, and the line #new-tab that says it to screen readers.
export const newTab = ' target="_blank" rel="noopener" aria-describedby="new-tab"';
export const localized = (value, lang = 'it') => raw(html`<span data-text-it="${value.it}" data-text-en="${value.en}">${value[lang]}</span>`);
const group = items => raw(items.join('\n'));

/**
 * An action link. An external platform (GitHub, Google Play, Nexus Mods, arXiv, Zenodo,
 * ORCID, OEIS) shows its mark left of the label and takes its colour on hover; any other
 * link keeps an arrow: → inside this site, ↗ elsewhere. The title names the card for screen readers.
 */
export function actionLink(href, text, { title, className, compact, drawing } = {}) {
  const mark = drawing ? null : brandFor(href);
  const internal = /^[/#.]/.test(href);
  const attrs = (className ? html` class="${className}"` : '') + (mark ? html` data-brand="${mark}"` : '');
  // Beside the main action of a card, the mark of a platform is enough: its name stays for screen readers.
  if (compact && mark) return html`<a href="${href}"${raw(attrs)}>${brand(mark)}<span class="sr-only">${text} · ${title}</span></a>`;
  return html`<a href="${href}"${raw(attrs)}>${mark ? brand(mark) : drawing ? icon(drawing) : ''}${text}${title ? raw(html`<span class="sr-only"> · ${title}</span>`) : ''}${mark || drawing ? '' : icon(internal ? 'arrow-right' : 'arrow-ne')}</a>`;
}

export function primaryCta(t, key, href) {
  return html`<a class="primary-cta" href="${href}">${label(t, key)}${icon('arrow-right')}</a>`;
}

/**
 * The certificates on a turntable: one in front, whole, the others edge-on at its two sides. Each card is a
 * button that opens the viewer; the script turns them (--s is the side, --n the distance from the front).
 */
export function certificateDeck({ copy }, entries, id) {
  const cards = entries.map(({ thumbnail, full, alt, title, issuer, year }, index) => {
    return html`<li style="--i:${index}"${raw(index ? '' : ' data-front')}><button type="button" class="deck-card" data-viewer="${id}" data-full="${full.src}" data-width="${full.width}" data-height="${full.height}" data-title="${title}" aria-label="${title}, ${issuer}, ${year}">${raw(img({ ...thumbnail, alt }, { sizes: '200px' }))}</button></li>`;
  });
  return html`<div class="deck"><ul class="deck-ring" style="--all:${entries.length}" data-label="guideCertificates" aria-label="${copy.it.guideCertificates}">${raw(cards.join(''))}</ul></div>`;
}

export function certificateViewer({ copy }, entries, id) {
  return html`<dialog class="certificate-viewer" id="${id}" aria-labelledby="${id}-title">
  <div class="viewer-bar"><h3 id="${id}-title"></h3><form method="dialog"><button class="viewer-step viewer-close" data-label="closeViewer" aria-label="${copy.it.closeViewer}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></form></div>
  <div class="viewer-stage"></div>
  <div class="viewer-foot"><button type="button" class="viewer-step" data-step="-1" data-label="viewerPrevious" aria-label="${copy.it.viewerPrevious}"><span aria-hidden="true">←</span></button><p class="viewer-count" aria-live="polite"><span class="viewer-index">1</span> / ${entries.length}</p><button type="button" class="viewer-step" data-step="1" data-label="viewerNext" aria-label="${copy.it.viewerNext}"><span aria-hidden="true">→</span></button></div>
</dialog>`;
}

export function statusPanel(t, { kind, heading, action, href }) {
  return html`<div class="status-panel ${kind}"><p class="status-code">${kind === 'not-found' ? '404' : icon('arrow-right')}</p><h3>${label(t, heading)}</h3>
  <a class="text-link" href="${href}">${label(t, action)} ${icon('arrow-right')}</a></div>`;
}
