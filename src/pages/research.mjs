import projects from '../../data/projects.json' with { type: 'json' };
import research from '../../data/research.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { actionLink, label, localized, oeisKind } from '../partials/components.mjs';
import { crumb } from '../partials/detail-page.mjs';
import { brandFor } from '../partials/icons.mjs';
import { sceneAgain } from '../partials/islet.mjs';
import { chart, configurations } from '../partials/ringmin.mjs';
import { scenes } from '../partials/scenes.mjs';

const project = projects.find(item => item.id === research.id);
const repository = research.repositories.find(item => item.project === research.id).url;

export const page = {
  path: project.page, titleKey: 'researchPageTitle', descriptionKey: 'researchPageLead', metaKey: 'researchPageMeta',
  styles: ['/styles/detail.css', '/styles/research.css'], scripts: ['/scripts/research.js'],
  // The scenes of the results in one picture (scripts/tools/make-images.mjs).
  image: '/assets/research/research-share-1200.png', imageCard: { width: 1200, height: 630, altKey: 'researchShareAlt' }, type: 'CollectionPage', accent: 'research', render,
  entities: (_url, author) => [
    ...research.papers.map(paper => ({
      '@type': 'ScholarlyArticle', '@id': paper.url + '#article',
      headline: paper.title, identifier: 'arXiv:' + paper.arxiv,
      datePublished: '20' + paper.arxiv.slice(0, 2), url: paper.url, sameAs: paper.url, author,
    })),
    // The Ringmin code and its archived release, both linked in the panels of its papers.
    {
      '@type': 'SoftwareSourceCode', '@id': repository + '#code', name: research.title, codeRepository: repository,
      programmingLanguage: project.stack, identifier: research.zenodo.url, sameAs: research.zenodo.url, author,
    },
  ],
};

// What the page shows of a result, a paper or a published OEIS contribution alike: the anchor of its panel,
// the keys of its texts (home: those of its card), its two labels and the figure beside its text, either
// the certified data or its scene again, larger.
const figures = {
  I: { draw: configurations, caption: 'ringminGridCaption' },
  II: { draw: chart, caption: 'ringminChartCaption' },
  I3322: { draw: ({ copy }) => sceneAgain({ copy, key: 'i3322SceneLabel' }) },
  NC: { draw: ({ copy }) => sceneAgain({ copy, key: 'crystalSceneLabel' }) },
  A290667: { draw: ({ copy }) => sceneAgain({ copy, key: 'treesLabel' }) },
};
export const results = [
  ...research.papers.map(paper => ({
    ...paper, anchor: 'paper-' + paper.id.toLowerCase(), home: 'paper' + paper.id, key: 'researchPaper' + paper.id,
    kind: () => localized(paper.field), source: 'arXiv ' + paper.arxiv, series: paper.number && research.title + ' ' + paper.number,
  })),
  ...research.sequences.map(sequence => ({
    ...sequence, anchor: 'oeis-' + sequence.id.toLowerCase(), home: 'sequence' + sequence.id, key: 'researchSequence' + sequence.id,
    kind: oeisKind, source: sequence.id,
  })),
];

// The results side by side, all the same size: the scene, the title, where it is published and what it says.
// The link of the title covers the whole tile and opens the panel in place of the board.
function tile(ctx, item) {
  const { t } = ctx;
  return html`<li class="result-tile"><div class="tile-scene" aria-hidden="true">${raw(scenes[item.id](ctx))}</div>
<div class="tile-body"><h2><a href="#${item.anchor}">${label(t, item.home + 'Title')}</a></h2>
<p class="tile-meta"><span>${item.kind(t, true)}</span> <span class="tile-source">${item.source}</span> <span class="tile-arrow" aria-hidden="true"><span class="tile-more">${label(t, 'openResult')}</span> →</span></p>
<p class="tile-text">${label(t, item.home + 'Highlight')}</p></div></li>`;
}

// The keys of a result (30/12/2026): the paper itself comes first, then its page and what checks it. On a phone the
// others keep their drawing alone.
function keys(t, item, ringmin) {
  const key = (href, text, options) => actionLink(href, text, { title: item.source, className: 'detail-link', ...options });
  const small = (href, text, drawing) => key(href, raw(html`<span class="key-name">${text}</span>`), { className: 'detail-link key-small', drawing });
  return [
    ...item.arxiv ? [key(item.url.replace('/abs/', '/pdf/'), label(t, 'researchPdfLink'), { drawing: 'file' }), small(item.url, label(t, 'researchPageLink'))]
      : [key(item.url, label(t, 'researchEntryLink'))],
    brandFor(item.repository) === 'github' ? small(item.repository, 'GitHub') : small(item.repository, label(t, 'researchFilesLink'), 'code'),
    ...ringmin ? [key(research.zenodo.url, 'Zenodo')] : [],
  ].join('');
}

// One result in full. research.css shows a panel only while the address points at it or inside it, in place of
// the board, so it opens without scripts, can be linked and closes with the browser's back. Its three
// parts are all in view, the figure beside them; on a small screen they are pages side by side, which their names and a
// finger turn. The keys stay in view under them. Two addresses of the earlier page, #ringmin and
// #riproducibilita, open the first paper of the series.
function panel(ctx, item) {
  const { t } = ctx, figure = figures[item.id];
  const ringmin = item.repository === repository, first = ringmin && item === results.find(other => other.repository === repository);
  return html`<section class="result-panel" id="${item.anchor}" aria-labelledby="${item.anchor}-title">
<div class="panel-head"${raw(first ? ' id="ringmin"' : '')}><div><h2 id="${item.anchor}-title" tabindex="-1">${label(t, item.home + 'Title')}</h2>
<p class="tile-meta"><span>${item.kind(t)}${item.series ? ' · ' + item.series : ''}</span> <span class="tile-source">${item.source}</span></p></div>
<a class="detail-link panel-close" href="#risultati">${label(t, 'closeResult')} <span aria-hidden="true">×</span></a></div>
<p class="panel-nav" hidden>${raw(['panelResult', 'panelDetails', 'panelMore'].map(key => html`<button type="button">${label(t, key)}</button>`).join(''))}</p>
<div class="panel-body" role="group" aria-labelledby="${item.anchor}-title">
<div class="panel-page"><p class="panel-result">${label(t, item.home + 'Highlight')}</p>
<figure class="panel-figure"><div class="panel-drawing">${raw(figure.draw(ctx))}</div>${figure.caption ? raw(html`<figcaption>${label(t, figure.caption)}</figcaption>`) : ''}</figure></div>
<div class="panel-page"><p>${label(t, item.home + 'Line')}</p>
<p class="panel-source" lang="en">${label(t, item.key + 'Title')}</p></div>
<div class="panel-page"><p>${label(t, item.key + 'Summary')}</p></div>
</div>
<div class="detail-links"${raw(first ? ' id="riproducibilita"' : '')}>${raw(keys(t, item, ringmin))}</div></section>`;
}

export function render(ctx) {
  const { route, t } = ctx;
  return html`<main id="main" tabindex="-1" class="detail-page">
${raw(crumb(ctx))}
<div class="research-board" id="risultati">
<div class="research-top"><img loading="lazy" src="/assets/about/ricerca-640.webp" width="640" height="553" alt=""><div><h1 id="page-title">${label(t, route.headingKey)}</h1>
<p class="detail-lead">${label(t, route.descriptionKey)}</p></div></div>
<ul class="result-tiles">
${raw(results.map(item => tile(ctx, item)).join('\n'))}
</ul></div>
${raw(results.map(item => panel(ctx, item)).join('\n'))}
</main>`;
}
