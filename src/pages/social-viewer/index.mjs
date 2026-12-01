import { readFileSync } from 'node:fs';
import projects from '../../../data/projects.json' with { type: 'json' };
import it from '../../../data/i18n/it.json' with { type: 'json' };
import { html, raw } from '../../lib/html.mjs';
import { actionLink, label, localized, primaryCta } from '../../partials/components.mjs';
import { cover as coverFigure, crumb, projectFacts, section } from '../../partials/detail-page.mjs';
import { renderTest } from './test.mjs';

const project = projects.find(item => item.id === 'social-viewer');
const link = type => project.links.find(item => item.type === type).url;
const privacy = readFileSync(new URL('./privacy.html', import.meta.url), 'utf8');
// Every rendition up to the original, so the cover fills its column (5 of 12 parts from 900 px).
const cover = project.cover;
const max = Math.max(...cover.variants.filter(v => v.width <= cover.nativeWidth).map(v => v.width));
const coverSizes = `(min-width: 900px) min(${max}px, calc((min(100vw, 1504px) - 170px) * 0.42)), min(${max}px, calc(100vw - 32px))`;

function renderProduct(ctx) {
  const { t } = ctx;
  return html`<main id="main" tabindex="-1" class="sv sv-product detail-page">
  ${raw(crumb(ctx))}
  <article class="detail-top detail-narrow" aria-labelledby="page-title">
    ${raw(coverFigure(cover, { sizes: coverSizes }))}
    <div class="detail-text"><p class="detail-kicker">${label(t, 'apps')}</p>
      <h1 id="page-title">${project.title}</h1>
      <p class="detail-lead">${localized(project.summary)}</p>
      ${raw(projectFacts(t, project))}
      <div class="detail-links sv-actions">
        ${raw(primaryCta(t, 'svInstall', link('store')))}
        ${raw(actionLink('./privacy/', 'Privacy', { className: 'detail-link' }))}
        ${raw(actionLink(link('repo'), 'GitHub', { className: 'detail-link' }))}
      </div>
    </div>
  </article>
  ${raw(section(t, 'svHowTitle', html`<ul class="detail-list sv-points">
    ${raw(['svShare', 'svRead', 'svHistory'].map(key => html`<li><p>${label(t, key)}</p></li>`).join(''))}
  </ul>`, 'come-funziona'))}
</main>`;
}

const shared = { styles: ['/styles/detail.css', '/styles/social-viewer.css'], image: cover.src };
// `title` names the document (from the dictionaries), `name` the page in its structured data.
const titled = route => ({ ...shared, ...route, title: it['title.' + route.path] });
export const socialViewerRoutes = [
  titled({ path: project.page, name: project.title,
    descriptionKey: 'svDescription', render: renderProduct,
    entities: (url, author) => [{
      '@type': 'MobileApplication', '@id': url + '#app', name: project.title, url: link('store'),
      applicationCategory: 'UtilitiesApplication', operatingSystem: 'Android',
      image: new URL(cover.src, url).href, description: project.description.it, author,
    }] }),
  titled({ path: link('test'), name: 'Diventa tester di Social Viewer',
    descriptionKey: 'svTestDescription', robots: 'noindex,follow', render: ctx => renderTest(ctx, link('store')) }),
  titled({ path: project.page + 'privacy/',
    name: 'Informativa sulla privacy di Social Viewer', descriptionKey: 'svPolicyDescription',
    render: ctx => crumb(ctx, { href: '../', text: 'Social Viewer' }) + privacy }),
];
