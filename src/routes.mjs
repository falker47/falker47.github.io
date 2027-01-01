import profile from '../data/profile.json' with { type: 'json' };
import it from '../data/i18n/it.json' with { type: 'json' };
import en from '../data/i18n/en.json' with { type: 'json' };
import { address, languages } from './lib/language.mjs';
import { author, origin, person } from './lib/person.mjs';
import { graph, render } from './pages/home.mjs';
import { render as notFound } from './pages/not-found.mjs';
import { page as research } from './pages/research.mjs';
import { page as gecko } from './pages/prof-gecko.mjs';
import { page as camaleonte } from './pages/camaleonte.mjs';
import { page as uses } from './pages/uses.mjs';
import { socialViewerRoutes } from './pages/social-viewer/index.mjs';

export { origin };

// The languages a page is built in: its two editions, or one page that speaks both (the 404, served at any address,
// and the QA-only styleguide).
export const editions = route => route.noindex ? [undefined] : languages;
export const localizedPaths = list => new Set(list.filter(route => !route.noindex).map(route => route.path));

const copy = { it, en };
// The page by its author, with the entities it describes, in one language.
function pageGraph(path, { type = 'WebPage', nameKey, descriptionKey, metaKey, entities }) {
  return lang => {
    const url = new URL(address(path, lang), origin).href;
    const parts = entities?.(url, author, lang) ?? [];
    // Without a key of its own, the name is the document's title before the author.
    const name = copy[lang][nameKey] ?? copy[lang]['title.' + path].split(' - ')[0];
    const document = { '@type': type, '@id': url + '#page', url, name, description: copy[lang][metaKey ?? descriptionKey], inLanguage: lang, author };
    if (type === 'CollectionPage' && parts.length) document.hasPart = parts.map(item => ({ '@id': item['@id'] }));
    else if (parts.length) document.mainEntity = { '@id': parts[0]['@id'] };
    return [person(lang), document, ...parts];
  };
}

// The document title adds the author's name; the heading keeps the page's own.
function detailRoute(page) {
  const titleKey = 'title.' + page.path;
  return {
    path: page.path, titleKey, title: it[titleKey], headingKey: page.titleKey, descriptionKey: page.descriptionKey, metaKey: page.metaKey,
    styles: page.styles ?? ['/styles/detail.css'], scripts: page.scripts, image: page.image, imageCard: page.imageCard, render: page.render, accent: page.accent,
    graph: pageGraph(page.path, { type: page.type, nameKey: page.titleKey, descriptionKey: page.descriptionKey, metaKey: page.metaKey, entities: page.entities }),
  };
}

export const routes = [
  {
    path: '/',
    title: it['title./'],
    descriptionKey: 'intro',
    styles: ['/styles/home.css', '/styles/sections.css', '/styles/about.css'], scripts: ['/scripts/about.js'],
    image: '/assets/images/maurizio-falconi-native.webp',
    graph,
    render,
  },
  {
    path: '/404.html', title: it['title./404.html'], noindex: true,
    descriptionKey: 'missingReason', styles: ['/styles/status.css'],
    image: profile.photo.src, render: notFound,
  },
  ...[research, gecko, camaleonte, uses].map(detailRoute),
  ...socialViewerRoutes.map(route => ({ ...route, graph: pageGraph(route.path, route) })),
];
