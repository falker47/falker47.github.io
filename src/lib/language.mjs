import { escapeHtml } from './html.mjs';

// Every public page has an edition for each language at an address of its own (01/01/2027): Italian at the route,
// English under /en/. Search engines index both, and each is complete without scripts.
export const languages = ['it', 'en'];
export const address = (path, lang) => (lang === 'en' ? '/en' : '') + path;

const textOf = attr => new RegExp('(<([a-z][\\w-]*)\\b[^<>]*\\s' + attr + '="([^"]*)"[^<>]*>)[^<]*(?=</\\2>)', 'g');

/**
 * The templates write Italian, with the key or both texts of whatever is translated beside it. This puts the
 * texts of one language in their place, for a page that speaks that language alone: `paths` are the pages with an
 * edition of their own, whose links stay in the language. A link with hreflang names its edition already.
 */
export function inLanguage(markup, { lang, copy, paths }) {
  const word = key => {
    if (typeof copy[lang][key] !== 'string') throw Error(`Missing ${lang} translation: ${key}`);
    return escapeHtml(copy[lang][key]);
  };
  const count = pattern => (markup.match(pattern) ?? []).length;
  const expected = count(/\sdata-i18n="/g);
  let replaced = 0;
  if (/\sdata-i18n-(?:alt|plural)=/.test(markup)) throw Error('Write out alternatives and plurals in both languages');
  return markup
    .replace(/<[a-z][^<>]*>/gi, tag => {
      const set = (name, value) => {
        const next = tag.replace(new RegExp(`(\\s${name}=)"[^"]*"`), (_, start) => `${start}"${value}"`);
        if (!new RegExp(`\\s${name}="`).test(tag)) throw Error(`No ${name} to translate in ${tag}`);
        tag = next;
      };
      const read = name => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
      if (read('data-label') !== undefined) set('aria-label', word(read('data-label')));
      if (read('data-meta-i18n') !== undefined) set('content', word(read('data-meta-i18n')));
      if (read('data-alt-it') !== undefined) {
        set('alt', read('data-alt-' + lang));
        tag = tag.replace(/\sdata-alt-(?:it|en)="[^"]*"/g, '');
      }
      const href = /^<a\s/i.test(tag) && !/\shreflang="/.test(tag) ? read('href') : undefined;
      if (href?.startsWith('/') && paths.has(href.split(/[?#]/)[0])) set('href', address(href, lang));
      return tag;
    })
    .replace(textOf('data-i18n'), (_, open, _name, key) => { replaced++; return open + word(key); })
    .replace(textOf('data-i18n-number'), (_, open, _name, value) => open + new Intl.NumberFormat(lang === 'it' ? 'it-IT' : 'en-US').format(Number(value)))
    .replace(/(<([a-z][\w-]*)\b[^<>]*)\sdata-text-it="([^"]*)" data-text-en="([^"]*)"([^<>]*>)[^<]*(?=<\/\2>)/g,
      (_, open, _name, it, en, close) => open + close + (lang === 'it' ? it : en))
    .replace(/$/, () => {
      if (replaced !== expected) throw Error(`${expected - replaced} translated element(s) hold more than their text`);
      return '';
    });
}
