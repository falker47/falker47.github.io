import { html, jsonScript, raw } from '../lib/html.mjs';
import { inLanguage } from '../lib/language.mjs';
import { newTab } from './components.mjs';
import { head } from './head.mjs';
import { header } from './header.mjs';
import { sprite } from './icons.mjs';
import { footer } from './footer.mjs';

// Every link that leaves the site opens in a new tab; one with its own rel (the Amazon links) keeps it.
const outbound = markup => markup.replace(/<a (?=[^>]*\bhref="https?:)[^>]*>/g, tag =>
  tag.slice(0, -1) + (/ rel="/.test(tag) ? newTab.replace(' rel="noopener"', '') : newTab) + '>');

// ctx.lang is the one language of the page, complete in its HTML; `paths` are the pages with an edition in each. Without
// it the page carries both dictionaries and its script puts the chosen one in place.
export async function layout(ctx, bundleScripts) {
  const { route, copy, t, lang, paths } = ctx;
  const page = html`<a class="skip" href="#main" data-i18n="skip">${t('skip')}</a>
${raw(header(ctx))}
${raw(route.path === '/'
    // On the phone the home's island runs edge to edge, so its sections bring their own gutters.
    ? route.render(ctx) + '\n' + footer(ctx)
    : '<div class="page">\n' + route.render(ctx) + '\n' + footer(ctx) + '\n</div>')}`;
  const linked = outbound(page);
  let content = html`${raw(head(ctx))}
<body${raw(route.accent ? html` data-accent="${route.accent}"` : '')}>
${raw(sprite(page))}
${raw(linked)}
${linked.includes('="new-tab"') ? raw(html`<span id="new-tab" hidden data-i18n="newTab">${t('newTab')}</span>`) : ''}`;
  if (lang) content = inLanguage(content, { lang, copy, paths });
  const keys = new Set(Array.from(content.matchAll(/\bdata-(?:i18n|label|meta-i18n)="([^"]+)"/g), match => match[1]));
  const scripts = [];
  if (/\bdata-(?:alt|text)-it="/.test(content)) scripts.push('/scripts/catalogue.js');
  scripts.push(...route.scripts ?? [], lang ? '/scripts/language.js' : '/scripts/i18n.js', '/scripts/components.js', '/scripts/animated-disclosures.js');
  if (route.qaScript) scripts.push(route.qaScript);
  if (route.path === '/') scripts.push('/scripts/nexus-downloads.mjs');
  const translations = {};
  for (const [language, dictionary] of Object.entries(copy)) {
    translations[language] = {};
    for (const key of keys) {
      if (typeof dictionary[key] !== 'string') throw Error(`Missing ${language} translation: ${key}`);
      translations[language][key] = dictionary[key];
    }
  }
  const bundle = await bundleScripts(scripts);
  return html`<!doctype html>
<html lang="${lang ?? 'it'}"${lang ? raw(html` data-lang="${lang}"`) : ''}>
${raw(content)}
${lang ? '' : raw(html`<script type="application/json" id="page-i18n">${jsonScript(translations)}</script>`)}
<script type="module">${raw(bundle)}</script>
</body>
</html>
`;
}
