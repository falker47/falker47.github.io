import { html, jsonScript, raw } from '../lib/html.mjs';
import { address, languages } from '../lib/language.mjs';

// The address names the language of a page. Two visits go on to the other edition before anything is drawn: an
// address of the earlier site, with ?lang=, and the Italian page reached from outside by a reader who chose
// English. A crawler has made no choice, so each edition stays where its address says. On an Italian page a browser
// in another language only shows the line that offers the English one, until the reader chooses with a flag.
export function addressLanguageScript(route, lang) {
  const other = languages.find(language => language !== lang);
  return html`<script id="site-language">
(() => {
  const query = new URLSearchParams(location.search);
  let asked = query.get('lang');
  query.delete('lang');
  ${lang === 'it' ? raw(`if (asked !== 'it' && asked !== 'en') {
    let saved;
    try { saved = localStorage.getItem('nexus-language'); } catch {}
    if (saved === 'en' && !document.referrer.startsWith(location.origin + '/')) asked = 'en';
    else if (saved !== 'it' && !/^it\\b/i.test(navigator.language || 'it')) document.documentElement.dataset.reader = 'en';
  }
  `) : ''}const rest = (query.size ? '?' + query : '') + location.hash;
  if (asked === ${jsonScript(other)}) location.replace(${jsonScript(address(route.path, other))} + rest);
  else if (asked === ${jsonScript(lang)} && /[?&]lang=/.test(location.search)) history.replaceState(history.state, '', location.pathname + rest);
})();
</script>`;
}

// A page that speaks both languages (the 404 and the stubs of the old addresses) chooses in the head, before the
// stylesheets. Italian remains the static HTML fallback.
export function initialLanguageScript(route, copy) {
  const key = route.titleKey ?? 'title.' + route.path;
  return html`<script id="site-language" data-title-it="${copy.it[key] ?? route.title}" data-title-en="${copy.en[key] ?? route.title}">
(() => {
  const valid = value => value === 'it' || value === 'en';
  let lang = new URLSearchParams(location.search).get('lang');
  if (!valid(lang) && location.pathname.startsWith('/en/')) lang = 'en';
  if (!valid(lang)) {
    try { lang = localStorage.getItem('nexus-language'); } catch {}
  }
  if (!valid(lang)) {
    const browser = navigator.language || navigator.languages?.[0];
    lang = !browser || /^it(?:-|$)/i.test(browser) ? 'it' : 'en';
  }
  const root = document.documentElement;
  root.lang = root.dataset.lang = lang;
})();
</script>`;
}

/** Under the header of an Italian page, for a browser in another language (approved on 01/01/2027). */
export const englishOffer = ({ route, lang }) => lang === 'it'
  ? html`<aside class="english-offer wrap" lang="en" aria-label="Language"><a href="${address(route.path, 'en')}" hreflang="en">Read this page in English <span aria-hidden="true">→</span></a></aside>` : '';

const flag = lang => html`<img class="lang-flag" src="/assets/images/flag-${lang}.svg" width="24" height="16" alt="" aria-hidden="true" loading="lazy">`;
const names = { it: 'Italiano', en: 'English' };

// The master's flags, in the header of every page: links to the two editions. A page that speaks both languages has
// two buttons instead, which work once the script runs.
export function flagSwitch(label, { route, lang }) {
  if (lang) return html`<div class="language" role="group" aria-label="${label}" data-label="language">
  ${raw(languages.map(language => html`<a href="${address(route.path, language)}" lang="${language}" hreflang="${language}" aria-label="${names[language]}"${raw(language === lang ? ' aria-current="true"' : '')}>${raw(flag(language))}</a>`).join('\n  '))}
</div>`;
  return html`<div class="language" role="group" aria-label="${label}" data-label="language">
  <button type="button" disabled data-lang="it" lang="it" aria-label="Italiano" aria-pressed="true">${raw(flag('it'))}</button>
  <button type="button" disabled data-lang="en" lang="en" aria-label="English" aria-pressed="false">${raw(flag('en'))}</button>
</div>`;
}
