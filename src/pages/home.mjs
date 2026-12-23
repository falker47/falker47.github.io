import { aboutSection } from './home/about.mjs';
import { categories, tabs, totals, workSection } from './home/work.mjs';
import { html, raw } from '../lib/html.mjs';
import { label, localized } from '../partials/components.mjs';
import { doorArt } from '../partials/hero-map.mjs';
import { brand, icon } from '../partials/icons.mjs';
import it from '../../data/i18n/it.json' with { type: 'json' };
import profile from '../../data/profile.json' with { type: 'json' };
import research from '../../data/research.json' with { type: 'json' };

export const graph = [
  {
    "@type": "WebSite",
    "@id": "https://falker47.github.io/#website",
    "url": "https://falker47.github.io/",
    "name": "Maurizio Falconi",
    "alternateName": "falker47",
    "publisher": {
      "@id": "https://falker47.github.io/#person"
    }
  },
  {
    "@type": "ProfilePage",
    "@id": "https://falker47.github.io/#profile",
    "url": "https://falker47.github.io/",
    "name": "Maurizio Falconi (falker47)",
    "primaryImageOfPage": {
      "@id": "https://falker47.github.io/#profile-image"
    },
    "mainEntity": {
      "@id": "https://falker47.github.io/#person"
    }
  },
  {
    "@type": "Person",
    "@id": "https://falker47.github.io/#person",
    "name": "Maurizio Falconi",
    "alternateName": "falker47",
    "url": "https://falker47.github.io/",
    "image": {
      "@id": "https://falker47.github.io/#profile-image"
    },
    "jobTitle": profile.role,
    "description": it.intro,
    "sameAs": [
      "https://github.com/falker47",
      "https://www.linkedin.com/in/mauriziofalconi/",
      "https://www.instagram.com/falker47/",
      "https://orcid.org/0009-0005-3162-3651",
      "https://scholar.google.com/citations?user=5xHRNvoAAAAJ",
      "https://oeis.org/wiki/User:Maurizio_Falconi"
    ],
    "knowsAbout": [
      "Applied AI",
      "AI in Business Processes",
      "Automation",
      "Algorithms",
      "Computational Research",
      "Data Engineering"
    ]
  },
  {
    "@type": "ImageObject",
    "@id": "https://falker47.github.io/#profile-image",
    "contentUrl": "https://falker47.github.io/assets/images/maurizio-falconi-native.webp",
    "url": "https://falker47.github.io/assets/images/maurizio-falconi-native.webp",
    "name": "Maurizio Falconi (falker47)",
    "caption": "Foto di Maurizio Falconi (falker47)"
  }
];

// The left column of the first screen: who I am. The introduction is the page's description, split into
// its two sentences: a phone shows only the first.
function identity({ t, copy }) {
  const [italian, english] = [copy.it, copy.en].map(({ intro }) => intro.split(/(?<=\.) /));
  if (italian.length !== 2 || english.length !== 2) throw Error('The introduction must have two sentences in both languages');
  const [first, rest] = italian.map((sentence, i) => localized({ it: sentence, en: english[i] }));
  const contact = (href, mark, name, attrs = '') => html`<a class="contact" href="${href}"${raw(attrs)} data-brand="${mark}">${brand(mark)}<span>${name}</span></a>`;
  return html`<div class="hero-identity">
<div class="hero-who"><img class="hero-photo" src="/assets/images/maurizio-falconi-native.webp" loading="lazy" width="256" height="256" alt=""><div><h1 id="hero-name">${profile.name}</h1><p class="hero-role">${profile.role}</p></div></div>
<p class="hero-intro">${first} <span class="hero-intro-rest">${rest}</span></p>
<nav class="hero-contacts" id="contatti" aria-label="${copy.it.contacts}" data-label="contacts">${raw(contact(profile.links.github, 'github', 'GitHub'))}${raw(contact(profile.links.linkedin, 'linkedin', 'LinkedIn'))}${raw(contact('mailto:' + profile.email, 'gmail', 'Email', html` aria-label="${t('email')}" data-label="email" title="Email"`))}</nav>
</div>`;
}

// The right column: the motto opens a map of what I made, a door for each tab of "I miei progetti", with
// its drawing, its number from the data, the tab's name and a line of details (one <span> each).
function doors({ t }) {
  const { rating, score } = totals;
  const words = key => label(t, key);
  const count = (value, key) => html`<span>${value} ${words(key)}</span>`;
  const contents = {
    software: {
      number: html`<b class="door-number">${totals.software}<span class="sr-only"> ${words('projectsWord')}</span></b>`,
      details: categories.map(({ key, items }) => count(items.length, key)) },
    // Both numbers follow the live Nexus client (scripts/nexus-downloads.mjs).
    modding: {
      number: html`<b class="door-number" data-i18n="moddingNumber">${t('moddingNumber')}</b>`,
      details: [html`<span>${words('factDownloads')}<span class="door-source"> ${words('onNexusMods')}</span></span>`,
        html`<span><span data-i18n="nexusModCount" data-nexus-stat="modCount">${t('nexusModCount')}</span> ${words('modsToggle')}</span>`] },
    research: {
      number: html`<b class="door-number">${totals.papers}</b>`,
      details: [html`${words('factPapers')}`, html`<span>${research.title}</span>`] },
    // Without ratings the door keeps its name and its subjects.
    teaching: {
      number: rating ? html`<b class="door-number">${localized(score)}<small aria-hidden="true">/5</small><span class="sr-only"> ${words('ratingOutOf')}</span></b>` : '',
      details: [html`${words('lessonsSubjects')}`, rating ? count(rating.count, rating.count === 1 ? 'reviewWord' : 'reviewsWord') : ''] },
  };
  return tabs.map(([id, title]) => {
    const { number, details } = contents[id];
    // #ricerca is the heading of the Research panel.
    const href = id === 'research' ? '#ricerca' : '#panel-' + id;
    return html`<li><a class="door door-${id}" href="${href}">${doorArt(id)}<strong class="door-title" data-i18n="${title}">${t(title)}</strong> ${raw(number)} <span class="door-meta">${raw(details.join(' '))}</span>${icon('arrow-right')}</a></li>`;
  }).join('\n');
}

export function render(ctx) {
  const { t, copy } = ctx;
  return html`<main id="main" tabindex="-1" class="home">
<div class="hero-band"><div class="wrap"><section class="hero-grid" aria-labelledby="hero-name">
${raw(identity(ctx))}
<div class="hero-map">
<p class="hero-motto">${label(t, 'mottoStart')} <em data-i18n="mottoEnd">${t('mottoEnd')}</em></p>
<nav aria-label="${copy.it.workAreas}" data-label="workAreas"><ul class="hero-doors">
${raw(doors(ctx))}
</ul></nav>
</div>
</section></div></div>
<div class="home-sections wrap">
${raw(aboutSection(ctx))}
${raw(workSection(ctx))}
</div>
</main>`;
}
