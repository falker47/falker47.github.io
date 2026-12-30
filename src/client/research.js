(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // A result of the research: the names of its three parts change the text beside the figure. On a small screen the
  // parts are pages side by side: the names bring them in and follow the finger. A closed result starts again.
  for (const names of document.querySelectorAll('.panel-nav')) {
    const pages = names.nextElementSibling, keys = Array.from(names.children);
    const left = i => pages.children[i].offsetLeft - pages.children[0].offsetLeft;
    const mark = at => {
      pages.dataset.page = at;
      keys.forEach((key, i) => {
        pages.children[i].classList.toggle('on', i === at);
        if (i === at) key.setAttribute('aria-current', 'true'); else key.removeAttribute('aria-current');
      });
    };
    keys.forEach((key, i) => key.addEventListener('click', () => {
      if (left(1)) pages.scrollTo({ left: left(i), behavior: reduced.matches ? 'auto' : 'smooth' });
      else mark(i);
    }));
    pages.addEventListener('scroll', () => { if (left(1)) mark(Math.round(pages.scrollLeft / left(1))); }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => {
      if (!pages.clientWidth) mark(0);
      else if (left(1)) pages.scrollLeft = left(Number(pages.dataset.page));
      // Side by side, they turn with the arrow keys too.
      if (left(1)) pages.tabIndex = 0; else pages.removeAttribute('tabindex');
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
