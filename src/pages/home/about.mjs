import credentials from '../../../data/certifications.json' with { type: 'json' };
import profile from '../../../data/profile.json' with { type: 'json' };
import research from '../../../data/research.json' with { type: 'json' };
import tutoring from '../../../data/tutoring.json' with { type: 'json' };
import { html, raw } from '../../lib/html.mjs';
import { img } from '../../lib/media.mjs';
import { aggregateRating, formatScore } from '../../lib/rating.mjs';
import { methodDrawing } from '../../partials/about-method.mjs';
import { studiesDrawing } from '../../partials/about-studies.mjs';
import { certificateDeck, label, localized } from '../../partials/components.mjs';
import { brand, brandInk, icon } from '../../partials/icons.mjs';
import { sceneId } from '../../partials/islet.mjs';
import { sceneKeys } from '../../partials/scenes.mjs';
import { results } from '../research.mjs';
import { categories, emblem } from './work.mjs';

// The figures beside the paragraphs, all counted from the data at build time. The Nexus total
// is the live counter of the Modding tab (same key, same snapshot); the rating is the weighted
// mean of the tutoring portals.
const integer = value => new Intl.NumberFormat('it-IT').format(value);
const rating = aggregateRating(tutoring.ratings);
const reviews = (copy, lang) => copy[lang][rating.count === 1 ? 'ratingReviewsOne' : 'ratingReviewsOther'].replace('{count}', rating.count);
const category = id => categories.find(item => item.id === id);
// Each figure wears the mark or emblem of the section it opens, on a badge of its colour (V5), like the
// Nexus emblem (the category emblems and the star white on a solid square, the GitHub mark on
// GitHub's dark, the Nexus emblem, the official arXiv logomark). The public repositories are the
// count GitHub shows on the profile (data/profile.json); the categories are those of "I miei progetti".
const figures = {
  repos: { key: 'factRepos', href: profile.links.github, tone: 'github', glyph: () => brand('github'), value: profile.githubRepositories.count },
  downloads: { key: 'factDownloads', href: '#panel-modding', tone: 'modding', glyph: () => brand('nexusmods'), live: 'moddingNumber' },
  ...Object.fromEntries(['app', 'tool', 'game'].map(id => [id, { key: category(id).key, href: '#progetti', tone: id, glyph: () => emblem(id), value: category(id).items.length }])),
  rating: rating && { href: '#panel-teaching', tone: 'tutoring', glyph: () => icon('star'),
    score: { it: formatScore(rating.score, 'it'), en: formatScore(rating.score, 'en') }, name: copy => ({ it: reviews(copy, 'it'), en: reviews(copy, 'en') }) },
  papers: { key: 'factPapers', href: '#ricerca', tone: 'research', glyph: () => brand('arxivmark'), value: research.papers.length },
};

// Each paragraph and, after it, its figure: who I am in short (the identity card), the studies (the
// pendulum and its simulation), the path (the certificate fan), the work and the method (a problem
// reduced to its general form), the way I work outside it, the research (its scenes) and the lessons. V5: the work paragraph is split in two, so the slides
// have similar lengths. Each paragraph opens under the name of its chapter, the same name the
// chapter's segment wears in the carousel controls.
export const aboutRows = [
  { text: 'intro', chapter: 'chapterIntro', figure: 'identity', art: ctx => identityCard(ctx) },
  { text: 'aboutStudies', chapter: 'chapterStudies', figure: 'studies', art: ctx => studiesDrawing(ctx) },
  { text: 'aboutWork', chapter: 'chapterPath', figure: 'work', art: ctx => certificates(ctx) },
  { text: 'aboutMethod', chapter: 'chapterWork', figure: 'method', art: ctx => methodDrawing(ctx) },
  { text: 'aboutApproach', chapter: 'chapterProjects', figure: 'approach', facts: ['repos', 'downloads', 'app', 'tool', 'game'] },
  { text: 'aboutResearch', chapter: 'research', figure: 'research', facts: ['papers'], more: resultScenes },
  { text: 'aboutTeaching', chapter: 'teachingTitle', figure: 'teaching', facts: ['rating'], more: ({ copy }) => reviewStrip(copy) },
];

// The photo, the name, the role and the three ways to reach me, each with its platform mark in its colours
// (the address is on Gmail). On the home #contatti is here: a link to it brings this slide in.
function identityCard({ copy }) {
  const contact = (mark, href, name, attrs = '') => html`<a class="contact" href="${href}"${raw(attrs)} style="--brand:${brandInk(mark)}" data-brand="${mark}">${brand(mark)}<span>${name}</span></a>`;
  return html`<div class="person">${raw(img(profile.photo, { className: 'portrait', sizes: '120px' }))}<div><p class="person-name">${profile.name}</p><p class="person-handle">@${profile.handle}</p><p class="person-role">${profile.role}</p></div></div>
<nav class="contacts" id="contatti" aria-label="${copy.it.contacts}" data-label="contacts">${raw(contact('github', profile.links.github, 'GitHub'))}${raw(contact('linkedin', profile.links.linkedin, 'LinkedIn'))}${raw(contact('gmail', 'mailto:' + profile.email, 'Email', html` aria-label="${copy.it.email}" data-label="email" title="Email"`))}</nav>`;
}

function fact({ t, copy }, item) {
  const value = item.live ? html`<strong class="fact-value" data-i18n="${item.live}">${t(item.live)}</strong>`
    : item.score ? html`<strong class="fact-value">${localized(item.score)}<span class="sr-only"> ${label(t, 'ratingOutOf')}</span></strong>`
    : html`<strong class="fact-value" data-i18n-number="${item.value}">${integer(item.value)}</strong>`;
  const name = item.key ? label(t, item.key) : localized(item.name(copy));
  return html`<li><a class="fact fact-${item.tone}" href="${item.href}"><span class="fact-glyph" aria-hidden="true">${item.glyph()}</span>${raw(value)}<span class="fact-label">${name}</span></a></li>`;
}

// The certificate fan; its heading is for screen readers, the fan's caption shows the count.
function certificates(ctx) {
  return html`<section class="credentials" id="certificazioni" aria-labelledby="credentials-title"><h3 class="sr-only" id="credentials-title">${label(ctx.t, 'guideCertificates')} · ${credentials.length}</h3>
${raw(certificateDeck(ctx, credentials, 'home-certificate'))}</section>`;
}

// V5: under the tutoring figures, a card of the students' reviews: the portal with its five stars,
// then one short excerpt at a time, quoted in Italian as written on Letuelezioni and signed with the
// student's name, month and year (in the reader's language), and a bar that marks the open one. The
// script advances them, a reader can swipe.
const month = (date, lang) => new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + '-15'));
function reviewStrip(copy) {
  const portal = tutoring.reviews[0].source;
  const items = tutoring.reviews.map(review => html`<li class="review"><blockquote lang="it"><p>${review.text}</p></blockquote><p class="review-by"><strong>${review.name}</strong> · ${localized({ it: month(review.date, 'it'), en: month(review.date, 'en') })}</p></li>`);
  const bar = tutoring.reviews.map((review, index) => index ? '<i></i>' : '<i class="on"></i>').join('');
  const stars = html`${icon('star')}`.repeat(5);
  return html`<div class="reviews" role="group" aria-label="${copy.it.reviewsLabel}" data-label="reviewsLabel"><p class="reviews-head"><img src="/assets/images/letuelezioni.png" width="20" height="20" alt="" loading="lazy">${portal}<span class="reviews-stars" aria-hidden="true">${raw(stars)}</span></p><ul class="reviews-track" tabindex="0">${raw(items.join(''))}</ul><span class="reviews-bar" aria-hidden="true">${raw(bar)}</span></div>`;
}

// The scene of each result, drawn once in the Research tab, as the way to its panel on /research/.
function resultScenes({ t }) {
  const items = results.map(item => html`<li><a href="/research/#${item.anchor}"><svg class="scene" viewBox="0 0 320 180" aria-hidden="true"><use href="#${sceneId(sceneKeys[item.id])}"/></svg><span class="sr-only">${label(t, item.home + 'Title')}</span></a></li>`);
  return html`<ul class="about-scenes">${raw(items.join(''))}</ul>`;
}

function aboutRow(ctx, row) {
  const figure = row.facts
    ? html`<figure class="about-figure figure-${row.figure}"><ul class="facts-list">${raw(row.facts.map(name => figures[name]).filter(Boolean).map(item => fact(ctx, item)).join(''))}</ul>${raw(row.more ? row.more(ctx) : '')}</figure>`
    : html`<figure class="about-figure figure-${row.figure}"${raw(['identity', 'work'].includes(row.figure) ? '' : ' aria-hidden="true"')}>${raw(row.art(ctx))}</figure>`;
  return html`<div class="about-row"><div class="about-text"><h3 class="about-chapter-title">${label(ctx.t, row.chapter)}</h3><p data-i18n="${row.text}">${ctx.t(row.text)}</p></div>${raw(figure)}</div>`;
}

// V5: the rows are the slides of a carousel, one paragraph at a time, in reading order, all as tall
// as the tallest so the controls never move. The controls in reading order: "Indietro", the chapters
// (one segment per paragraph, each named and a button to its paragraph), the counter that tells screen
// readers the paragraph changed, "Avanti". On a phone the chapters take a row of their own above the
// two steps; from 900 px the row runs under the whole slide, the steps at its two ends. On the last
// paragraph "Avanti" becomes "I miei progetti" and opens that section. They wait for the script;
// without it the rows stay in a column.
function carouselNav(t, copy) {
  const chapters = aboutRows.map((row, index) => html`<button type="button" class="about-chapter${index ? '' : ' on'}"${raw(index ? '' : ' aria-current="step"')}>${label(t, row.chapter)}</button>`).join('');
  const back = html`<button type="button" class="about-step" data-step="-1">${icon('chevron-left')}${label(t, 'aboutPrevious')}</button>`;
  const next = html`<button type="button" class="about-step" data-step="1"><span class="about-step-next">${label(t, 'aboutNext')}</span><span class="about-step-end" hidden>${label(t, 'myProjects')}</span>${icon('chevron-right')}</button>`;
  return html`<div class="about-nav" hidden>${raw(back)}<div class="about-progress" role="group" aria-label="${copy.it.aboutChapters}" data-label="aboutChapters">${raw(chapters)}</div><p class="about-count" aria-live="polite"><span class="about-index">1</span> / ${aboutRows.length}</p>${raw(next)}</div>`;
}

// Under the closed title, what the section holds: the path in three words and the certificates.
const certificateCount = { it: integer(credentials.length), en: new Intl.NumberFormat('en-US').format(credentials.length) };
const aboutTeaser = { it: `Fisica, dati e AI · ${certificateCount.it} certificazioni`, en: `Physics, data and AI · ${certificateCount.en} certificates` };

export function aboutSection(ctx) {
  const { t, copy } = ctx;
  const rows = aboutRows.map(row => aboutRow(ctx, row)).join('');
  // The profile links live in the footer of every page.
  return html`<details class="about" id="chi-sono"><summary><h2>${label(t, 'about')}</h2><span class="section-teaser">${localized(aboutTeaser)}</span></summary><div class="about-content"><div class="about-carousel"><div class="about-rows">${raw(rows)}</div>${raw(carouselNav(t, copy))}</div></div></details>`;
}
