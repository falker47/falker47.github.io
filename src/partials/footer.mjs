import profile from '../../data/profile.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { brand, icon } from './icons.mjs';

// Every place to find me, with monochrome marks: GitHub's, line icons for the rest. Platforms keep
// their names, the lessons the name of the portal they open; the site's pages are labelled from the
// dictionaries.
export const footerLinks = [
  ['linkedin', profile.links.linkedin, 'LinkedIn'],
  ['github', profile.links.github, 'GitHub'],
  ['mail', `mailto:${profile.email}`, 'Email'],
  ['ringmin', '/research/', 'research'],
  ['oeis', profile.links.oeis, 'OEIS'],
  ['orcid', profile.links.orcid, 'ORCID'],
  ['lessons', profile.links.tutoring, 'Letuelezioni'],
  ['file', '/uses/', 'navUses'],
];
// The hero of the home shows these three on the same screen: its footer leaves them out.
const heroContacts = ['linkedin', 'github', 'mail'];

// One footer on every page, in one row: the signature "Maurizio Falconi falker47", a link to the
// home, then the links; each keeps its name in a label that only wide screens show. A phone shows
// the signature as plain text on a row of its own above the marks: a link would need a 44 px row,
// and the home's first screen has no room for it. On the home the hero holds the contacts and
// #contatti: the footer keeps the other five links, their names always shown, in a list with its
// own name and no id.
export function footer({ route, t, copy }) {
  const home = route.path === '/';
  const listed = home ? footerLinks.filter(([glyph]) => !heroContacts.includes(glyph)) : footerLinks;
  const listName = home ? 'navMore' : 'navContact';
  const links = listed.map(([glyph, href, name]) => {
    const text = /^[A-Z]/.test(name) ? html`<span class="footer-label">${name}</span>` : html`<span class="footer-label" data-i18n="${name}">${t(name)}</span>`;
    return html`<a href="${href}">${glyph === 'github' ? brand('github') : icon(glyph)}${raw(text)}</a>`;
  }).join('');
  const signature = html`<span class="footer-name">${profile.name}</span> <span class="footer-handle">${profile.handle}</span>`;
  return html`<footer class="site-footer${home ? ' wrap' : ''}"><a class="footer-home" href="/"><span>${raw(signature)}</span></a><p class="footer-sign">${raw(signature)}</p>
<nav${raw(home ? '' : ' id="contatti"')} aria-label="${copy.it[listName]}" data-label="${listName}">${raw(links)}</nav></footer>`;
}
