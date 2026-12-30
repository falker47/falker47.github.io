import { html, raw } from '../lib/html.mjs';
import { label, primaryCta } from '../partials/components.mjs';

// The way back (29/12/2026): the little man on a planet of the sky, where nothing has been built yet, as the motto says.
export function render({ t, copy }) {
  return html`<script>
  if (location.pathname.startsWith('/Nexus-portfolio/')) {
    const projects = location.pathname.split('/').some(part => part === 'projects' || part === 'projects.html');
    location.replace('/' + location.search + (projects ? '#progetti' : ''));
  }
</script>
<main id="main" tabindex="-1" class="status-main not-found">
  <div class="lost" aria-hidden="true"><img loading="lazy" class="lost-planet" src="/assets/sky/ringed.svg" width="420" height="340" alt=""><img loading="lazy" class="lost-man" src="/assets/about/omino-verde.webp" width="220" height="450" alt=""></div>
  <div class="lost-words">
    <p class="status-code">HTTP 404</p>
    <h1>${label(t, 'missingPage')}</h1>
    <p class="status-description">${label(t, 'missingReason')}</p>
    <div class="status-actions">
      ${raw(primaryCta(t, 'backHome', '/'))}
      <a class="detail-link" href="/#progetti">${label(t, 'myProjects')}</a>
    </div>
    <noscript><p lang="en">${copy.en.missingPage}. <a href="/">${copy.en.backHome}</a> · <a href="/#progetti">${copy.en.myProjects}</a></p></noscript>
  </div>
</main>`;
}
