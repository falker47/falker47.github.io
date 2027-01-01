import { aboutSection } from './home/about.mjs';
import { tabs, workSection } from './home/work.mjs';
import { html, raw } from '../lib/html.mjs';
import { picture } from '../lib/media.mjs';
import { label } from '../partials/components.mjs';
import { icon } from '../partials/icons.mjs';
import profile from '../../data/profile.json' with { type: 'json' };
import { address, languages } from '../lib/language.mjs';
import { author, origin, person } from '../lib/person.mjs';

export function graph(lang) {
  const url = origin + address('/', lang);
  const image = { '@id': origin + '/#profile-image' };
  const portrait = origin + '/assets/images/maurizio-falconi-native.webp';
  return [
    { '@type': 'WebSite', '@id': origin + '/#website', url: origin + '/', name: profile.name, alternateName: profile.handle, inLanguage: languages, publisher: author },
    { '@type': 'ProfilePage', '@id': url + '#profile', url, name: `${profile.name} (${profile.handle})`, inLanguage: lang, primaryImageOfPage: image, mainEntity: author },
    { ...person(lang), image },
    { '@type': 'ImageObject', ...image, contentUrl: portrait, url: portrait, name: `${profile.name} (${profile.handle})`, caption: `${lang === 'it' ? 'Foto di' : 'Photo of'} ${profile.name} (${profile.handle})` },
  ];
}

// The width that src/styles/home.css gives the island, whose limits these repeat: a short window, a wide
// one, a tablet, a phone.
const islandSizes = ['(min-width: 1000px) and (max-height: 740px) min(100vw - 396px, (100vh - 286px) * 1.395)',
  '(min-width: 1000px) min(100vw - 396px, 1108px, (100vh - 330px) * 1.395)',
  '(min-width: 600px) min(100vw - 80px, max(320px, (100vh - 408px) * 1.395))', '100vw'].join(', ');

// The four places of the island, each a link over its place that opens its tab in "I miei progetti".
// Box and name are in percent of the picture (src/styles/home.css sets the name's place per layout).
export function render(ctx) {
  const { t, copy } = ctx;
  const links = tabs.map(([id, key]) => html`<a class="place place-${id}" href="#panel-${id}"><span class="place-name">${label(t, key)}${icon('arrow-right')}</span></a>`).join('\n');
  return html`<main id="main" tabindex="-1" class="home">
<section class="hero wrap" aria-label="Maurizio Falconi">
<div class="hero-lead"><h1>${label(t, 'headlineStart')} <em data-i18n="headlineEnd">${t('headlineEnd')}</em></h1></div>
<div class="island">${raw(picture(profile.island, { className: 'island-picture', fetchpriority: 'high', sizes: islandSizes }))}
<svg class="island-leads" viewBox="0 0 1396 1001" aria-hidden="true"><path d="M105 245H219M-20 489H184M1278 245H1196M1416 489H1282"/><circle cx="225" cy="245" r="7"/><circle cx="190" cy="489" r="7"/><circle cx="1190" cy="245" r="7"/><circle cx="1276" cy="489" r="7"/></svg>
<nav aria-label="${copy.it.workAreas}" data-label="workAreas">${raw(links)}</nav></div>
</section>
<div class="home-sections wrap">
${raw(aboutSection(ctx))}
${raw(workSection(ctx))}
</div>
</main>`;
}
