import profile from '../../data/profile.json' with { type: 'json' };
import { label } from './components.mjs';
import { html, raw } from '../lib/html.mjs';
import { brand, icon } from './icons.mjs';

// Every place to find me, with the monochrome marks of the hero's identity card: GitHub's mark,
// line icons for the rest. Platforms keep their names; the site's pages and the lessons are labelled
// from the dictionaries.
export const footerLinks = [
  ['linkedin', profile.links.linkedin, 'LinkedIn'],
  ['github', profile.links.github, 'GitHub'],
  ['mail', `mailto:${profile.email}`, 'Email'],
  ['ringmin', '/research/', 'research'],
  ['oeis', profile.links.oeis, 'OEIS'],
  ['orcid', profile.links.orcid, 'ORCID'],
  ['lessons', profile.links.tutoring, 'tutoring'],
  ['file', '/uses/', 'navUses'],
];

// One footer on every page: the signature, a link to the home, then the links. On the home the
// identity card holds #contatti, so the footer's list takes the id only on the other pages.
export function footer({ route, t, copy }) {
  const home = route.path === '/';
  const links = footerLinks.map(([glyph, href, name]) => {
    const text = /^[A-Z]/.test(name) ? raw(html`<span>${name}</span>`) : label(t, name);
    return html`<a href="${href}">${glyph === 'github' ? brand('github') : icon(glyph)}${text}</a>`;
  }).join('');
  return html`<footer class="site-footer${home ? ' wrap' : ''}"><a class="footer-home" href="/"><span class="footer-name">${profile.name}</span><span class="footer-handle">@${profile.handle}</span></a>
<nav${raw(home ? '' : ' id="contatti"')} aria-label="${copy.it.navContact}" data-label="navContact">${raw(links)}</nav></footer>`;
}
