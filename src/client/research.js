(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // A result of the research on a small screen: its three parts are pages side by side, and their names bring them in
  // and follow the finger. A closed result starts again. On a wider screen the parts are all there (research.css).
  for (const names of document.querySelectorAll('.panel-nav')) {
    const pages = names.nextElementSibling, keys = Array.from(names.children);
    const left = i => pages.children[i].offsetLeft - pages.children[0].offsetLeft;
    let now;
    const mark = at => {
      if (at === now) return;
      now = at;
      keys.forEach((key, i) => { if (i === at) key.setAttribute('aria-current', 'true'); else key.removeAttribute('aria-current'); });
    };
    keys.forEach((key, i) => key.addEventListener('click', () => pages.scrollTo({ left: left(i), behavior: reduced.matches ? 'auto' : 'smooth' })));
    pages.addEventListener('scroll', () => { const step = left(1); if (step) mark(Math.round(pages.scrollLeft / step)); }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => {
      // Side by side, they turn with the arrow keys too.
      if (left(1)) { pages.tabIndex = 0; pages.scrollLeft = left(now); }
      else { pages.removeAttribute('tabindex'); if (!pages.clientWidth) mark(0); }
    }).observe(pages);
    names.hidden = false;
    mark(0);
  }

  // Research: the address opens and closes a result (research.css). Here the tile grows into its panel and back, where
  // the browser can; the other ways in and out (back, forward, an older browser) get a short fade. The focus follows.
  const board = document.querySelector('.research-board');
  const tiles = Array.from(board.querySelectorAll('.result-tile')), way = tile => tile.querySelector('h2 a');
  const from = id => tiles.forEach(tile => tile.toggleAttribute('data-from', way(tile).hash === '#' + id));
  let growing = false;
  board.parentNode.addEventListener('click', event => {
    const link = event.target.closest('.result-tile h2 a, .panel-close');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    from(link.matches('.panel-close') ? link.closest('.result-panel').id : link.hash.slice(1));
    if (reduced.matches || !document.startViewTransition) return;
    event.preventDefault();
    growing = true;
    document.startViewTransition(() => { location.hash = link.hash; }).ready.catch(() => {});
  });
  addEventListener('hashchange', () => {
    const panel = document.querySelector('.result-panel:is(:target, :has(:target))'), tile = board.querySelector('[data-from]');
    if (!growing && !reduced.matches) (panel || board).animate({ opacity: [0, 1] }, { duration: 220, easing: 'ease-out' });
    growing = false;
    if (panel) { from(panel.id); panel.querySelector('h2').focus({ preventScroll: true }); }
    else if (tile && ['', '#risultati'].includes(location.hash)) way(tile).focus({ preventScroll: true });
  });
})();
