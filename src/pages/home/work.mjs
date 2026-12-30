import featured from '../../../data/mods.json' with { type: 'json' };
import nexus from '../../../data/nexus-mods.json' with { type: 'json' };
import snapshot from '../../../data/nexus-downloads.json' with { type: 'json' };
import projects from '../../../data/projects.json' with { type: 'json' };
import research from '../../../data/research.json' with { type: 'json' };
import tutoring from '../../../data/tutoring.json' with { type: 'json' };
import { html, raw } from '../../lib/html.mjs';
import { img } from '../../lib/media.mjs';
import { aggregateRating, formatScore } from '../../lib/rating.mjs';
import { actionLink, label, localized, newTab, oeisKind, primaryCta } from '../../partials/components.mjs';
import { brand, icon } from '../../partials/icons.mjs';
import { sceneFile, sceneKeys } from '../../partials/scenes.mjs';
import { reviewQuote } from './about.mjs';

// "I miei progetti": every project lives here. All groups are rendered at build
// time; the client only shows one tab and one category at a time.
const visible = projects.filter(item => !item.hidden).sort((a, b) => a.order - b.order);
// A category is a button with an object of the islets on it (29/12/2026): the phone, the chest of tools and the scroll of
// the stall, the controller and the puzzle of the forge.
const things = { app: ['telefono', 150], game: ['controller', 335], tool: ['cassetta', 208], mod: ['puzzle', 348], translation: ['pergamena', 268] };
const thing = id => raw(html`<img class="result-thing" loading="lazy" src="/assets/about/${things[id][0]}.webp" width="${things[id][1]}" height="200" alt="">`);
export const categories = [
  { id: 'app', key: 'appsCount' },
  { id: 'game', key: 'gamesCount' },
  { id: 'tool', key: 'toolsCount' },
].map(category => ({ ...category, items: visible.filter(item => item.category === category.id) }));
export const counts = Object.fromEntries(categories.map(category => [category.id, category.items.length]));
export const modGroups = [
  { id: 'mod', key: 'modsToggle' },
  { id: 'translation', key: 'translationsToggle' },
].map(group => ({ ...group, items: nexus.mods.filter(mod => mod.kind === group.id) }));

if (featured.profile !== 'https://www.nexusmods.com/profile/falker47/mods') throw Error('Unexpected Nexus profile');
const covers = new Map(featured.items.map(item => [Number(/\/mods\/(\d+)$/.exec(item.url)[1]), item]));
const { ratings } = tutoring;
const number = value => raw(html`<span data-i18n-number="${value}">${new Intl.NumberFormat('it-IT').format(value)}</span>`);
const join = items => raw(items.join('\n'));
const cardSizes = '(min-width: 1000px) 400px, (min-width: 600px) 55vw, 80vw';

// A card link reads "Apri", "Play Store", "Prova l'app" or "GitHub"; a repository with its own name keeps it.
// External platforms show their mark (actionLink); the other links keep an arrow.
function projectLink(t, project, entry, index) {
  const text = entry.type === 'repo' ? (entry.label.it === 'Repo GitHub' ? 'GitHub' : localized(entry.label))
    : entry.type === 'store' ? 'Play Store' : label(t, entry.type === 'test' ? 'tryApp' : 'openLink');
  return actionLink(entry.url, text, { title: project.title, compact: index > 0 });
}

// A published app needs no tester link on its card: its project page keeps the tester programme.
export const cardLinks = project => project.links.filter(entry => entry.type !== 'test' || !project.links.some(link => link.type === 'store'));

function projectCard(t, project) {
  // The title opens the project's own page when this site has one. V5: its "Scheda" label sits on
  // the cover (part of the link's name, the arrow is CSS), and the link spreads over the cover, so
  // the picture opens the page too.
  const title = project.page ? html`<a href="${project.page}"${raw(newTab)}>${project.title} <span class="cover-chip" data-i18n="projectPage">${t('projectPage')}</span></a>` : html`${project.title}`;
  return html`<li class="card">
<div class="card-cover">${raw(img(project.cover, { sizes: cardSizes }))}</div>
<div class="card-body"><h4>${raw(title)}</h4>
<p class="card-meta"><span class="card-kind">${localized(project.kind)}</span><span class="card-stack">${project.stack.join(' · ')}</span></p>
<p class="card-summary">${localized(project.summary)}</p>
<p class="card-links">${join(cardLinks(project).map((entry, index) => projectLink(t, project, entry, index)))}</p></div></li>`;
}

function rail(copy, cards, modifier = '', attrs = '', foot = '') {
  return html`<div class="rail${modifier}">
<ul class="rail-track"${raw(attrs)}>
${join(cards)}
</ul>
<p class="rail-steps"><button type="button" class="rail-step" data-step="-1" data-label="railPrevious" aria-label="${copy.it.railPrevious}" hidden><span aria-hidden="true">←</span></button><button type="button" class="rail-step" data-step="1" data-label="railNext" aria-label="${copy.it.railNext}" hidden><span aria-hidden="true">→</span></button></p>${raw(foot)}
</div>`;
}

// The counts are the category toggles, tiles like the research count; one is pressed at a time.
// A lead tile (the Nexus total) may precede them. Without scripts every group is listed under its own label.
function picker({ t, copy }, name, groups, labelKey, card, modifier = '', lead = '') {
  const toggles = groups.map((group, index) => html`<button type="button" class="picker-toggle result cat-${group.id}" data-group="${group.id}" aria-pressed="${index === 0}">${thing(group.id)}<span class="result-body"><strong class="result-value">${group.items.length}</strong><span class="result-label">${label(t, group.key)}</span></span></button>`);
  const sections = groups.map(group => html`<section class="picker-group" data-group="${group.id}" aria-labelledby="${name}-${group.id}">
<p class="picker-heading" id="${name}-${group.id}">${group.items.length} ${label(t, group.key)}</p>
${raw(rail(copy, group.items.map(item => card(t, item)), modifier))}
</section>`);
  return html`<div class="picker">
<div class="results-row picker-head">${raw(lead)}<div class="picker-bar" role="group" data-label="${labelKey}" aria-label="${copy.it[labelKey]}" hidden>${join(toggles)}</div></div>
${join(sections)}
</div>`;
}

const shortGame = game => game.replace(' Special Edition', ' SE');
function modCard(t, mod) {
  const cover = covers.get(mod.modId);
  const links = [actionLink(mod.url, 'Nexus', { title: mod.name })];
  if (cover?.repo) links.push(actionLink(cover.repo, 'GitHub', { title: mod.name, compact: true }));
  const translation = mod.kind === 'translation';
  // Its two figures stand over the keys, each in a plate with its sign.
  const stat = (sign, value, word) => html`<span class="mod-stat">${icon(sign)}<strong>${number(value)}</strong> <span>${label(t, word)}</span></span>`;
  // Every card shows a picture: the cover from data/mods.json, else the Nexus picture (translations
  // too, with an "IT" badge). A mod that Nexus shows without one gets a typographic cover.
  const picture = cover ? img(cover.cover, { sizes: '(min-width: 600px) 386px, 80vw' })
    : mod.image ? html`<img src="${mod.image.src}" width="${mod.image.width}" height="${mod.image.height}" alt="" loading="lazy" decoding="async">` : null;
  const head = picture
    ? html`<div class="card-cover">${raw(picture)}${translation ? raw('<b class="cover-badge">IT</b>') : ''}</div>`
    : html`<div class="card-cover mod-type"><b>${translation ? 'IT' : 'MOD'}</b><span>${mod.game}</span></div>`;
  return html`<li class="card mod-card${translation ? ' translation' : ''}">
${raw(head)}
<div class="card-body"><h4>${mod.name}</h4>
<p class="card-meta"><span class="card-kind">${shortGame(mod.game)}</span><span class="card-stack" lang="en">${mod.category ?? mod.game}</span></p>
<p class="mod-stats">${raw(stat('download', mod.downloads, 'downloadsWord'))} ${raw(stat('thumb', mod.endorsements, mod.endorsements === 1 ? 'endorsementWord' : 'endorsementsWord'))}</p>
<p class="card-links">${join(links)}</p></div></li>`;
}

// Before the Modding toggles: the unique downloads of the Nexus profile, the live total.
function nexusTotal(t) {
  return html`<a class="result nexus-total" href="${featured.profile}">${brand('nexusmods')}<span class="result-body"><strong class="result-value" data-i18n="moddingNumber">${t('moddingNumber')}</strong><span class="result-label">${label(t, 'factDownloads')}</span></span><span class="result-arrow" aria-hidden="true">↗</span></a>`;
}

// V5: a paper is a project card: its scene as the cover, its field and the arXiv number in the meta
// line, the result in the words of a summary as long as the others, arXiv and GitHub at the foot. A published OEIS contribution is the
// same card with its sequence number.
function resultCard(ctx, item, { key, kind, source, platform }) {
  const { t, copy } = ctx, alt = sceneKeys[item.id];
  // The code has its button when it is on GitHub; the programs of a paper that keeps them on arXiv are on its page.
  const links = [actionLink(item.url, platform, { title: source })];
  if (item.repository.startsWith('https://github.com/')) links.push(actionLink(item.repository, 'GitHub', { title: source, compact: true }));
  return html`<li class="card paper-card"><div class="card-cover"><img loading="lazy" src="${sceneFile(item.id)}" width="320" height="180" alt="${copy.it[alt]}" data-alt-it="${copy.it[alt]}" data-alt-en="${copy.en[alt]}" decoding="async"></div>
<div class="card-body"><h4>${label(t, key + item.id + 'Title')}</h4>
<p class="card-meta"><span class="card-kind">${kind}</span><span class="card-stack">${source}</span></p>
<p class="card-summary">${label(t, key + item.id + 'Card')}</p>
<p class="card-links">${join(links)}</p></div></li>`;
}

const paperCard = (ctx, paper) => resultCard(ctx, paper, { key: 'paper', platform: 'arXiv', kind: localized(paper.field), source: 'arXiv ' + paper.arxiv });
const sequenceCard = (ctx, sequence) => resultCard(ctx, sequence, { key: 'sequence', platform: 'OEIS', kind: oeisKind(ctx.t, true), source: sequence.id });

// Before the rail, how many papers and how many OEIS contributions, counted from data/research.json. The first key opens
// the research page; the second opens there the contribution, while it is the only one.
export const sequencesHref = '/research/' + (research.sequences.length === 1 ? '#oeis-' + research.sequences[0].id.toLowerCase() : '');
function researchCounts(t) {
  const key = (href, mark, value, text) => html`<a class="result" href="${href}">${brand(mark)}<span class="result-body"><strong class="result-value">${value}</strong><span class="result-label">${label(t, text)}</span></span><span class="result-arrow" aria-hidden="true">→</span></a>`;
  return html`<div class="results-row picker-head research-head">${raw(key('/research/', 'arxivmark', research.papers.length, 'papersLabel'))}${raw(key(sequencesHref, 'oeis', research.sequences.length, research.sequences.length === 1 ? 'sequencesLabelOne' : 'sequencesLabelOther'))}</div>`;
}

// The rating of a portal is a key like the other counts: its logo, the mean with its stars, how many votes it comes from.
function ratingKey({ t, copy }, rating) {
  const words = Object.fromEntries(Object.entries(copy).map(([lang, dictionary]) =>
    [lang, dictionary[rating.ratings === 1 ? 'ratingOne' : 'ratingOther'].replace('{count}', rating.ratings).replace('{source}', rating.source)]));
  const score = localized(Object.fromEntries(Object.keys(copy).map(lang => [lang, formatScore(rating.score, lang)])));
  return html`<a class="result" href="${rating.url}"><img class="platform-logo" src="/assets/images/${rating.source.toLowerCase()}.png" alt="" width="48" height="48" loading="lazy"><span class="result-body"><strong class="result-value">${score}<span class="sr-only"> ${label(t, 'ratingOutOf')}</span><span class="rating-stars" aria-hidden="true">${raw(html`${icon('star')}`.repeat(rating.scale))}</span></strong><span class="result-label">${localized(words)}</span></span><span class="result-arrow" aria-hidden="true">↗</span></a>`;
}

// The reviews of the students, four at a time, each with the mark of the portal where it was written; a dot for every four.
const dots = tutoring.reviews.filter((review, index) => index % 4 === 0).map((review, index) => index ? '<i></i>' : '<i class="on"></i>').join('');
const praise = review => html`<li>${raw(reviewQuote(review, html`<img src="/assets/images/${review.source.toLowerCase()}.png" alt="${review.source}" width="48" height="48" loading="lazy">`))}</li>`;

// Under the closed title, what the section holds, counted from the data: the software, every
// published mod, the papers, the OEIS contributions (not on a phone, where the line is full) and the lessons' rating
// (the weighted mean of the portals).
function workTeaser() {
  const rating = aggregateRating(tutoring.ratings);
  const text = (lang, words) => {
    const number = value => new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-US').format(value);
    const software = categories.reduce((sum, category) => sum + category.items.length, 0);
    const parts = [`${number(software)} software`, `${number(nexus.mods.length)} ${words.mods}`, `${number(research.papers.length)} ${words.papers}`];
    return [parts.join(' · '), rating ? ` · ${words.lessons} ${formatScore(rating.score, lang)}/5` : ''];
  };
  const it = text('it', { mods: 'mod', papers: 'paper', lessons: 'lezioni' }), en = text('en', { mods: 'mods', papers: 'papers', lessons: 'lessons' });
  return html`${localized({ it: it[0], en: en[0] })}<span class="teaser-oeis"> · ${research.sequences.length} OEIS</span>${localized({ it: it[1], en: en[1] })}`;
}

// The four tabs, which are also the four places of the island (src/pages/home.mjs). Each is an islet of
// "Su di me" on the same sandy path, and the little man walks to the open one.
export const tabs = [['software', 'softwareTitle', 'progetti'], ['modding', 'moddingTitle', 'modding'], ['research', 'researchTitle', 'ricerca'], ['teaching', 'teachingTitle', 'lezioni']];
const isle = (name, width, height) => html`<img loading="lazy" src="/assets/about/${name}.webp" width="${width}" height="${height}" alt="">`;
const path = html`<svg class="tabs-way" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M50 28C100 28 100 12 150 12S200 28 250 28 300 12 350 12"/></svg><span class="tabs-walker" aria-hidden="true">${raw(isle('omino-verde', 220, 450))}</span>`;

// The short addresses of two tabs: /#ricerca and /#lezioni (the footer's link on every page).
const anchors = { research: 'ricerca', teaching: 'lezioni' };

export function workSection(ctx) {
  const { t, copy } = ctx;
  const tab = ([id, key, islet], index) => html`<button id="tab-${id}" role="tab" type="button" aria-selected="${index === 0}" aria-controls="panel-${id}" tabindex="${index === 0 ? 0 : -1}" data-panel="${id}">${raw(isle(islet + '-640', 640, 560))}${label(t, key)}</button>`;
  const panel = (id, key, intro, body, title) => html`<section class="work-panel" id="panel-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0">
<h3 class="panel-heading"${raw(anchors[id] ? html` id="${anchors[id]}"` : '')}>${label(t, key)}</h3><p class="category-intro">${title ? raw(html`<strong class="lessons-title">${label(t, title)}</strong> `) : ''}${label(t, intro)}</p>
${raw(body)}
</section>`;
  const power = research.repositories.find(item => item.project === 'power-ringmin').url;
  return html`<details class="work" id="progetti"><summary><h2 id="work-title">${label(t, 'myProjects')}</h2><span class="section-teaser">${raw(workTeaser())}</span></summary>
<div class="work-content"><div class="work-tabs" role="tablist" aria-label="${copy.it.workAreas}" data-label="workAreas" hidden>${raw(path)}${join(tabs.map(tab))}</div>
<div class="work-panels">
${raw(panel('software', 'softwareTitle', 'softwareIntro', picker(ctx, 'software', categories, 'softwareCategories', projectCard)))}
${raw(panel('modding', 'moddingTitle', 'moddingIntro', picker(ctx, 'modding', modGroups, 'moddingCategories', modCard, ' rail-mods', nexusTotal(t))))}
${raw(panel('research', 'researchTitle', 'researchIntro', html`${raw(researchCounts(t))}
${raw(rail(copy, [...research.papers.map(paper => paperCard(ctx, paper)), ...research.sequences.map(sequence => sequenceCard(ctx, sequence))], ' rail-papers'))}
<p class="research-foot">${label(t, 'researchAlso')} ${raw(actionLink(power, 'Power-Ringmin'))} <span aria-hidden="true">·</span> ${raw(actionLink(research.zenodo.url, 'Zenodo'))}</p>`))}
${raw(panel('teaching', 'teachingTitle', 'lessonsText', html`<div class="results-row picker-head rating-head">${join(ratings.map(rating => ratingKey(ctx, rating)))}
${raw(primaryCta(t, 'lessonsCta', tutoring.portal))}</div>
${raw(rail(copy, tutoring.reviews.map(praise), ' rail-praise', html` aria-label="${copy.it.reviewsLabel}" data-label="reviewsLabel"`, html`<p class="reviews-bar" aria-hidden="true">${raw(dots)}</p>`))}`, 'lessonsTitle'))}
</div></div></details>`;
}
