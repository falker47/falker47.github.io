import projects from '../../data/projects.json' with { type: 'json' };
import research from '../../data/research.json' with { type: 'json' };
import { html, raw } from '../lib/html.mjs';
import { label, localized } from '../partials/components.mjs';
import { action, detailPage, facts, folds, section } from '../partials/detail-page.mjs';
import { bellScene } from '../partials/i3322.mjs';
import { treeScene } from '../partials/trees.mjs';

const project = projects.find(item => item.id === research.id);
const repository = research.repositories.find(item => item.project === research.id).url;

export const page = {
  path: project.page, titleKey: 'researchPageTitle', descriptionKey: 'researchPageLead',
  image: project.cover.variants.at(-1).src, type: 'CollectionPage', accent: 'research', render,
  entities: (_url, author) => [
    ...research.papers.map(paper => ({
      '@type': 'ScholarlyArticle', '@id': paper.url + '#article',
      headline: paper.title, identifier: 'arXiv:' + paper.arxiv,
      datePublished: '20' + paper.arxiv.slice(0, 2), url: paper.url, sameAs: paper.url, author,
    })),
    // The code and its archived release, both linked on the page.
    {
      '@type': 'SoftwareSourceCode', '@id': repository + '#code', name: research.title, codeRepository: repository,
      programmingLanguage: project.stack, identifier: research.zenodo.url, sameAs: research.zenodo.url, author,
    },
  ],
};

// A result: what it says, a second line, then the original title with its link and a longer summary.
// The Ringmin code is linked at the top of the page, any other here. A result with a scene on its card
// shows it here too: its second line may refer to it.
const scenes = { I3322: bellScene, A290667: treeScene };
function publication(ctx, item, home, key) {
  const { t } = ctx, scene = scenes[item.id];
  return html`<div class="detail-paper">
    ${scene ? raw(html`<div class="detail-scene">${raw(scene(ctx))}</div>`) : ''}
    <p class="detail-result">${label(t, home + item.id + 'Highlight')}</p>
    <p>${label(t, home + item.id + 'Line')}</p>
    <p class="detail-source" lang="en"><a href="${item.url}">${label(t, key + item.id + 'Title')} <span aria-hidden="true">↗</span></a></p>
    <p>${label(t, key + item.id + 'Summary')}</p>
    ${item.repository === repository ? '' : raw(html`<p>${raw(action(t, item.repository, 'researchCodeLink'))}</p>`)}
  </div>`;
}
const paperText = (ctx, paper) => publication(ctx, paper, 'paper', 'researchPaper');

// One row for each line of research, so the closed page fits the first screen: the Ringmin series with
// its papers under their own headings and links (#paper-i, #paper-ii), then every other paper and every
// published OEIS contribution, titled as in the Research tab of the home.
const series = research.papers.filter(paper => paper.number), others = research.papers.filter(paper => !paper.number);
const seriesRow = ctx => section(ctx.t, 'researchProgramName', html`<p>${label(ctx.t, 'researchProgramSummary')}</p>
    ${raw(series.map(paper => html`<h3 id="paper-${paper.id.toLowerCase()}">Paper ${paper.number}. ${label(ctx.t, 'paper' + paper.id + 'Title')}</h3>
    ${raw(paperText(ctx, paper))}`).join('\n'))}
    <h3 id="riproducibilita">${label(ctx.t, 'researchReproTitle')}</h3>
    <p>${label(ctx.t, 'researchReproText')}</p>`, 'ringmin', html`${research.title} · ${series.length} ${label(ctx.t, 'papersLabel')}`);
const paperRow = (ctx, paper) => section(ctx.t, 'paper' + paper.id + 'Title', paperText(ctx, paper), 'paper-' + paper.id.toLowerCase(),
  html`${localized(paper.field)} · arXiv ${paper.arxiv}`);
const sequenceRow = (ctx, sequence) => section(ctx.t, 'sequence' + sequence.id + 'Title', publication(ctx, sequence, 'sequence', 'researchSequence'),
  'oeis-' + sequence.id.toLowerCase(), html`OEIS ${sequence.id}`);

export function render(ctx) {
  const { t } = ctx;
  const repo = research.repositories.find(item => item.project === research.id);
  return detailPage(ctx, {
    kicker: 'research', media: project.cover, altKey: 'researchImageAlt',
    spec: facts(t, [['specKind', localized(research.facts.kind)], ['specStack', research.facts.stack.join(' · ')], ['specWhere', localized(research.facts.where)]]),
    actions: [action(t, repo.url, 'researchRepoLink'), action(t, research.zenodo.url, 'researchZenodoLink')],
    body: folds([seriesRow(ctx), ...others.map(paper => paperRow(ctx, paper)), ...research.sequences.map(sequence => sequenceRow(ctx, sequence))]),
  });
}
