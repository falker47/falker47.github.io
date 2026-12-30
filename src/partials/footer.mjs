import profile from '../../data/profile.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { brand, icon } from './icons.mjs';

// Every place to find me, with monochrome marks: GitHub's mark,
// line icons for the rest. Platforms keep their names; the site's pages and the lessons are labelled
// from the dictionaries. The lessons open their tab on the home, where both portals are.
export const footerLinks = [
  ['linkedin', profile.links.linkedin, 'LinkedIn'],
  ['github', profile.links.github, 'GitHub'],
  ['mail', `mailto:${profile.email}`, 'Email'],
  ['ringmin', '/research/', 'research'],
  ['oeis', profile.links.oeis, 'OEIS'],
  ['orcid', profile.links.orcid, 'ORCID'],
  ['lessons', '/#lezioni', 'teachingTitle'],
  ['file', '/uses/', 'navUses'],
];

// One footer on every page, in one row: the signature "Maurizio Falconi falker47", a link to the
// home, then the links; each keeps its name in a label that only wide screens show. A phone shows
// the signature as plain text on a row of its own above the marks: a link would need a 44 px row,
// and the home's first screen has no room for it. On the home the identity card of "Su di me" holds #contatti,
// so the footer's list takes the id only on the other pages.
export function footer({ route, t, copy }) {
  const home = route.path === '/';
  const links = footerLinks.map(([glyph, href, name]) => {
    const text = /^[A-Z]/.test(name) ? html`<span class="footer-label">${name}</span>` : html`<span class="footer-label" data-i18n="${name}">${t(name)}</span>`;
    return html`<a href="${href}">${glyph === 'github' ? brand('github') : icon(glyph)}${raw(text)}</a>`;
  }).join('');
  const signature = html`<span class="footer-name">${profile.name}</span> <span class="footer-handle">${profile.handle}</span>`;
  return html`<footer class="site-footer${home ? ' wrap' : ''}"><a class="footer-home" href="/"><span>${raw(signature)}</span></a><p class="footer-sign">${raw(signature)}</p>
<nav${raw(home ? '' : ' id="contatti"')} aria-label="${copy.it.navContact}" data-label="navContact">${raw(links)}</nav></footer>`;
}
