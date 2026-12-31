import credentials from '../../../data/certifications.json' with { type: 'json' };
import profile from '../../../data/profile.json' with { type: 'json' };
import research from '../../../data/research.json' with { type: 'json' };
import tutoring from '../../../data/tutoring.json' with { type: 'json' };
import { html, raw } from '../../lib/html.mjs';
import { img } from '../../lib/media.mjs';
import { aggregateRating, formatScore } from '../../lib/rating.mjs';
import { certificateDeck, certificateViewer, label, localized } from '../../partials/components.mjs';
import { brand, icon } from '../../partials/icons.mjs';
import { results } from '../research.mjs';

// The figures under the paragraphs, all counted from the data at build time. The Nexus total
// is the live counter of the Modding tab (same key, same snapshot); the rating is the weighted
// mean of the tutoring portals.
// What has no platform mark wears an object of the islets, like the categories of "I miei progetti": the medal of the
// certificates, the telescope that brings the one in front closer, the pupils' backpack and books beside their reviews.
const objects = { medaglia: 157, telescopio: 163, zaino: 230 };
const object = name => raw(html`<img class="fact-thing" loading="lazy" src="/assets/about/${name}.webp" width="${objects[name]}" height="200" alt="">`);
const integer = value => new Intl.NumberFormat('it-IT').format(value);
const rating = aggregateRating(tutoring.ratings);
const reviews = (copy, lang) => copy[lang][rating.count === 1 ? 'ratingReviewsOne' : 'ratingReviewsOther'].replace('{count}', rating.count);
// Each figure wears the mark of the place it opens, on a badge of its colour. The public
// repositories are the count GitHub shows on the profile (data/profile.json).
const figures = {
  repos: { key: 'factRepos', href: profile.links.github, tone: 'github', glyph: () => brand('github'), value: profile.githubRepositories.count },
  downloads: { key: 'factDownloads', href: '#panel-modding', tone: 'modding', glyph: () => brand('nexusmods'), live: 'moddingNumber' },
  papers: { key: 'factPapers', href: '#ricerca', tone: 'research', glyph: () => brand('arxivmark'), value: research.papers.length },
  sequence: { key: 'factSequence', href: '/research/#' + results.find(item => item.id === research.sequences[0].id).anchor, tone: 'oeis', glyph: () => brand('oeis'), value: research.sequences.length },
  rating: rating && { href: '#panel-teaching', tone: 'tutoring', glyph: () => object('zaino'),
    score: { it: formatScore(rating.score, 'it'), en: formatScore(rating.score, 'en') }, name: copy => ({ it: reviews(copy, 'it'), en: reviews(copy, 'en') }) },
};
const facts = (ctx, ...names) => html`<ul class="facts-list">${raw(names.map(name => figures[name]).filter(Boolean).map(item => fact(ctx, item)).join(''))}</ul>`;

// "Su di me" as a journey (29/12/2026): six islets in the night, one for each chapter, and the little man of
// the home who walks from one to the next. `size` is the picture, `wide` and `tall` its width on a wide and on
// a narrow screen in units of the script, `feet` where he stands on it, in fractions of the picture, and how much
// taller he is there; `set` moves an islet off the way, across and down, in fractions of its width.
export const aboutRows = [
  { text: 'aboutStudies', chapter: 'chapterStudies', islet: 'studi', size: [965, 1056], wide: .97, tall: .91, feet: [.681, .709], set: [-.036, -.02] },
  { text: 'aboutWork', chapter: 'chapterPath', islet: 'percorso', size: [1179, 801], wide: 1.09, tall: 1.08, feet: [.764, .664], on: ctx => certificates(ctx), more: ctx => certificateFacts(ctx) },
  { text: 'aboutMethod', chapter: 'chapterWork', islet: 'lavoro', size: [1206, 977], wide: 1.05, tall: 1.06, feet: [.686, .682] },
  { text: 'aboutApproach', chapter: 'chapterProjects', islet: 'progetti', size: [1184, 1049], wide: 1.02, tall: 1.02, feet: [.568, .725], more: ctx => facts(ctx, 'repos', 'downloads') },
  { text: 'aboutResearch', chapter: 'research', islet: 'ricerca', size: [1190, 1028], wide: 1.03, tall: 1.04, feet: [.624, .712], more: ctx => facts(ctx, 'papers', 'sequence') },
  { text: 'aboutTeaching', chapter: 'teachingTitle', islet: 'lezioni', size: [1197, 1041], wide: 1.01, tall: 1.03, feet: [.66, .745, 1.22], more: ctx => reviewStrip(ctx) },
];

// Who I am, always above the journey: the photo, the name, the role, what I do in short and the three ways
// to reach me, each with its platform mark in its colours (the address is on Gmail). #contatti is here.
function identityCard({ t, copy }) {
  const contact = (mark, href, name, attrs = '') => html`<a class="contact" href="${href}"${raw(attrs)} data-brand="${mark}">${brand(mark)}<span>${name}</span></a>`;
  return html`<div class="about-me">${raw(img(profile.photo, { className: 'portrait', sizes: '64px' }))}<div class="person-who"><p class="person-name">${profile.name}</p><p class="person-role">${profile.role}</p></div><p class="person-intro" data-i18n="aboutIntro">${t('aboutIntro')}</p>
<nav class="contacts" id="contatti" aria-label="${copy.it.contacts}" data-label="contacts">${raw(contact('github', profile.links.github, 'GitHub'))}${raw(contact('linkedin', profile.links.linkedin, 'LinkedIn'))}${raw(contact('gmail', 'mailto:' + profile.email, 'Email', html` aria-label="${copy.it.email}" data-label="email" title="Email"`))}</nav></div>`;
}

function factBody({ t, copy }, item) {
  const value = item.live ? html`<strong class="fact-value" data-i18n="${item.live}">${t(item.live)}</strong>`
    : item.score ? html`<strong class="fact-value">${localized(item.score)}<span class="sr-only"> ${label(t, 'ratingOutOf')}</span></strong>`
    : html`<strong class="fact-value" data-i18n-number="${item.value}">${integer(item.value)}</strong>`;
  const name = item.key ? label(t, item.key) : localized(item.name(copy));
  return html`<a class="fact fact-${item.tone}" href="${item.href}"><span class="fact-glyph" aria-hidden="true">${item.glyph()}</span>${raw(value)}<span class="fact-label">${name}</span></a>`;
}
const fact = (ctx, item) => html`<li>${raw(factBody(ctx, item))}</li>`;

// The certificates turn on the round stage of their islet; beside the words, their count and the name of the
// one in front, a button that enlarges it.
function certificates(ctx) {
  return html`<section class="credentials" id="certificazioni" aria-labelledby="credentials-title"><h3 class="sr-only" id="credentials-title">${label(ctx.t, 'guideCertificates')} · ${credentials.length}</h3>${raw(certificateDeck(ctx, credentials, 'home-certificate'))}</section>`;
}
function certificateFacts({ t }) {
  const [front] = credentials;
  return html`<div class="facts-list facts-path"><p class="fact fact-path"><span class="fact-glyph" aria-hidden="true">${object('medaglia')}</span><strong class="fact-value">${credentials.length}</strong><span class="fact-label">${label(t, 'deckCount')}</span></p><button type="button" class="fact fact-front"><span class="fact-glyph" aria-hidden="true">${object('telescopio')}</span><span class="sr-only">${label(t, 'deckEnlarge')}: </span><strong class="front-title">${front.title}</strong><span class="fact-label front-meta">${front.issuer} · ${front.year}</span></button></div>`;
}

// The students' reviews: the mean rating with its five stars, then one short excerpt at a time, quoted in
// Italian as written on Letuelezioni and signed with the student's name, month and year (in the reader's
// language), the portal and the dots that mark the open one. The script advances them, a reader can swipe.
const month = (date, lang) => new Intl.DateTimeFormat(lang, { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date + '-15'));
// A recommendation of Superprof carries no date.
export const reviewQuote = (review, mark = '') => html`<blockquote lang="it"><p>${review.text}</p></blockquote><p class="review-by">${raw(mark)}<strong>${review.name}</strong>${raw(review.date ? html` · ${localized({ it: month(review.date, 'it'), en: month(review.date, 'en') })}` : '')}</p>`;
// "Su di me" has room for two lines: the reviews with a shorter excerpt.
export const shortReviews = tutoring.reviews.filter(review => review.short).map(review => ({ ...review, text: review.short }));
function reviewStrip(ctx) {
  const { copy } = ctx;
  const portal = shortReviews[0].source;
  const items = shortReviews.map(review => html`<li class="review">${raw(reviewQuote(review))}</li>`);
  const bar = shortReviews.map((review, index) => index ? '<i></i>' : '<i class="on"></i>').join('');
  const stars = html`${icon('star')}`.repeat(5);
  const score = rating ? factBody(ctx, figures.rating) : '';
  return html`<div class="reviews" role="group" aria-label="${copy.it.reviewsLabel}" data-label="reviewsLabel"><div class="reviews-head">${raw(score)}<span class="reviews-stars" aria-hidden="true">${raw(stars)}</span></div><ul class="reviews-track" tabindex="0">${raw(items.join(''))}</ul><p class="reviews-foot"><span class="reviews-bar" aria-hidden="true">${raw(bar)}</span><img src="/assets/images/letuelezioni.png" width="20" height="20" alt="" loading="lazy"><span>${portal}</span></p></div>`;
}

// `loading` comes first: a copy of the tag made by the script would start the download at `src`.
const still = (name, width, height, attrs = '') => html`<img loading="lazy" src="/assets/about/${name}.webp"${raw(attrs)} width="${width}" height="${height}" alt="">`;
const sign = (t, before, name) => html`<span class="islet-sign" aria-hidden="true"><small>${label(t, before)}</small>${label(t, name)}</span>`;

function aboutRow(ctx, row, index) {
  const [width, height] = row.size;
  const picture = still(row.islet + '-640', width, height, html` srcset="/assets/about/${row.islet}-640.webp 640w, /assets/about/${row.islet}.webp ${width}w" sizes="(min-width: 1100px) 46vw, 72vw"`);
  return html`<article class="about-row"><figure class="islet islet-${row.islet}" style="--wide:${row.wide};--tall:${row.tall};--z:${9 - index}" data-feet="${row.feet.join(' ')}"${raw(row.set ? html` data-set="${row.set.join(' ')}"` : '')}><span class="islet-float">${raw(picture)}</span>${raw(row.on ? html`<div class="islet-float islet-on">${raw(row.on(ctx))}</div>` : '')}${raw(sign(ctx.t, 'aboutNextStop', row.chapter))}</figure><div class="about-text"><h3 data-i18n="${row.text}Lead">${ctx.t(row.text + 'Lead')}</h3><p data-i18n="${row.text}">${ctx.t(row.text)}</p>${raw(row.more ? row.more(ctx) : '')}</div></article>`;
}

// What only the script moves: the two stones it repeats between the islets, the little man and, after the last stop, the
// island of the home, the way to "I miei progetti": a copy without its little man, since he is already on the way.
function sky(t) {
  const stones = still('sasso1', 80, 74, ' class="stone"') + still('sasso2', 55, 61, ' class="stone"');
  return html`<div class="trip-world" aria-hidden="true" hidden>${raw(stones)}<div class="trip-walker"><span><span><i></i>${raw(still('omino-verde', 220, 450))}</span></span></div></div><a class="islet islet-home" href="#progetti" style="--wide:1.2;--tall:1.2;--z:3" tabindex="-1" aria-hidden="true" hidden><span class="islet-float">${raw(still('casa-vuota', 640, 451))}</span>${raw(sign(t, 'aboutThen', 'myProjects'))}</a>`;
}

// The way: a sandy path with the six stops, each a button to its islet, walked up to the open one, and the
// counter that tells screen readers the stop changed. It waits for the script; without it the stops stay in
// a column, each islet beside its words.
const wave = 'M100 34C150 34 150 14 200 14S250 34 300 34 350 14 400 14 450 34 500 34 550 14 600 14';
function way(t, copy) {
  const line = kind => html`<svg class="${kind}" viewBox="50 0 600 48" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg>`;
  const stops = aboutRows.map((row, index) => html`<button type="button" class="about-chapter"${raw(index ? '' : ' aria-current="step"')}><i></i>${label(t, row.chapter)}</button>`).join('');
  return html`<div class="about-nav" role="group" aria-label="${copy.it.aboutChapters}" data-label="aboutChapters" hidden>${raw(line('way') + line('way walked') + stops)}<p class="about-count sr-only" aria-live="polite"><span class="about-index">1</span> / ${aboutRows.length}</p></div>`;
}

// Under the closed title, what the section holds: the path in three words and the certificates.
const certificateCount = { it: integer(credentials.length), en: new Intl.NumberFormat('en-US').format(credentials.length) };
const aboutTeaser = { it: `Fisica, dati e AI · ${certificateCount.it} certificazioni`, en: `Physics, data and AI · ${certificateCount.en} certificates` };

export function aboutSection(ctx) {
  const { t, copy } = ctx;
  const rows = aboutRows.map((row, index) => aboutRow(ctx, row, index)).join('');
  // The profile links live in the footer of every page.
  return html`<details class="about" id="chi-sono"><summary><h2>${label(t, 'about')}</h2><span class="section-teaser">${localized(aboutTeaser)}</span></summary><div class="about-content">${raw(identityCard(ctx))}<div class="about-carousel"><div class="about-rows">${raw(sky(t))}${raw(rows)}</div>${raw(way(t, copy))}</div>${raw(certificateViewer(ctx, credentials, 'home-certificate'))}</div></details>`;
}
