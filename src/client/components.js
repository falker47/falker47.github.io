(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Header: on a phone the three links open from the menu button.
  const header = document.querySelector('.site-header');
  const menu = header && header.querySelector('.menu-button');
  function setMenu(open) {
    if (!menu) return;
    header.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  if (menu) {
    menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
    header.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || menu.getAttribute('aria-expanded') !== 'true') return;
      setMenu(false);
      menu.focus();
    });
    document.addEventListener('click', event => {
      if (!header.contains(event.target) || event.target.closest('.site-nav a')) setMenu(false);
    });
    matchMedia('(min-width: 700px)').addEventListener('change', () => setMenu(false));
  }

  for (const list of document.querySelectorAll('[role="tablist"]')) {
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    const walker = list.querySelector('.tabs-walker');
    const box = list.nextElementSibling;
    let at = 0;
    // A shorter tab must not pull the page down under the reader: the panels keep the height the scroll needs, no more.
    function keep(change) {
      const open = !list.hidden && list.closest('details').open;
      box.style.minHeight = open ? box.offsetHeight + 'px' : '';
      change();
      if (open) box.style.minHeight = Math.max(0, scrollY + innerHeight - document.documentElement.scrollHeight + box.offsetHeight) + 'px';
    }
    // On another screen the section has another height.
    addEventListener('resize', () => { box.style.minHeight = ''; });
    // On the islets of "I miei progetti" the little man walks to the open one, and the cards come from that side.
    function walk(to) {
      const steps = Math.abs(to - at);
      if (!steps) return;
      const back = to < at;
      at = to;
      list.style.setProperty('--at', to);
      list.style.setProperty('--lean', to % 2);
      list.parentNode.style.setProperty('--from', back ? '-32px' : '32px');
      if (reduced.matches) return;
      walker.classList.toggle('back', back);
      walker.firstChild.animate({ translate: ['0 0', '0 -14%', '0 0'] }, { duration: 260, iterations: 3, composite: 'add' }).onfinish = () => { if (at === to) walker.classList.remove('back'); };
    }
    function select(current) {
      if (walker) walk(tabs.indexOf(current));
      keep(() => tabs.forEach((tab, i) => {
        tab.tabIndex = tab === current ? 0 : -1;
        tab.setAttribute('aria-selected', String(tab === current));
        panels[i].hidden = tab !== current;
      }));
      // The tabs of "I miei progetti" set its accent; Software keeps the default blue.
      const work = list.closest('.work');
      if (work) {
        if (current.dataset.panel === 'software') delete work.dataset.accent;
        else work.dataset.accent = current.dataset.panel;
      }
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
          Home: 0, End: tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(tabs[next]);
        tabs[next].focus();
      });
    });
    list.closest('.work')?.classList.add('work-enhanced');
    select(tabs[0]);
    list.hidden = false;
  }

  // Category toggles: every group is in the page, one shows at a time.
  for (const picker of document.querySelectorAll('.picker')) {
    const bar = picker.querySelector('.picker-bar');
    const toggles = Array.from(bar.querySelectorAll('.picker-toggle'));
    const groups = Array.from(picker.querySelectorAll('.picker-group'));
    function show(name) {
      toggles.forEach(toggle => toggle.setAttribute('aria-pressed', String(toggle.dataset.group === name)));
      groups.forEach(group => { group.hidden = group.dataset.group !== name; });
    }
    toggles.forEach(toggle => toggle.addEventListener('click', () => show(toggle.dataset.group)));
    picker.classList.add('picker-enhanced');
    show(toggles[0].dataset.group);
    bar.hidden = false;
  }

  // Rails: the arrows move by one card, by a page of four with the reviews; touch and keyboard scroll natively. A rail that shows all its
  // cards hides the arrows; the observer brings them back when it scrolls again (a resize, or its
  // category shown).
  for (const rail of document.querySelectorAll('.rail')) {
    const track = rail.querySelector('.rail-track');
    const steps = Array.from(rail.querySelectorAll('.rail-step')), dots = rail.querySelectorAll('.reviews-bar i');
    function update() {
      const end = track.scrollWidth - track.clientWidth - 2;
      if (!track.clientWidth) return;
      dots.forEach((dot, i) => dot.classList.toggle('on', i === Math.round(track.scrollLeft / track.clientWidth)));
      steps.forEach(step => {
        step.hidden = end <= 0;
        step.disabled = Number(step.dataset.step) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= end;
      });
    }
    steps.forEach(step => {
      step.addEventListener('click', () => {
        const card = track.querySelector('.card');
        const width = (card ? card.getBoundingClientRect().width : track.clientWidth) + parseFloat(getComputedStyle(track).columnGap || 0);
        track.scrollBy({ left: Number(step.dataset.step) * width, behavior: reduced.matches ? 'auto' : 'smooth' });
      });
    });
    // The reviews hold no link: the list takes the focus and the arrow keys do what the arrows do.
    if (dots.length) track.addEventListener('keydown', event => {
      const step = steps[['ArrowLeft', 'ArrowRight'].indexOf(event.key)];
      if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      step.click();
    });
    track.addEventListener('scroll', update, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
    // The reviews go on by themselves every ten seconds while they are in view and nobody is on them, then start again.
    // An arrow, on the page or on the keyboard, or a swipe stops them for good.
    if (dots.length && !reduced.matches && 'IntersectionObserver' in window) {
      let timer, over = false, from = 0;
      const next = () => {
        if (over || rail.querySelector(':focus-visible')) return;
        const last = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
        track.scrollTo({ left: last ? 0 : track.scrollLeft + track.clientWidth, behavior: 'smooth' });
      };
      const seen = new IntersectionObserver(entries => {
        clearInterval(timer);
        if (entries[entries.length - 1].isIntersecting) timer = setInterval(next, 10000);
      }, { threshold: .5 });
      const stop = () => { seen.disconnect(); clearInterval(timer); };
      seen.observe(track);
      rail.addEventListener('pointerenter', () => { over = true; });
      rail.addEventListener('pointerleave', () => { over = false; });
      steps.forEach(step => step.addEventListener('click', stop));
      track.addEventListener('touchstart', () => { from = track.scrollLeft; }, { passive: true });
      ['touchend', 'touchcancel'].forEach(type => track.addEventListener(type, () => { if (Math.abs(track.scrollLeft - from) > 8) stop(); }));
    }
    rail.railFit = update;
    update();
  }
  const fitRails = details => details.querySelectorAll('.rail').forEach(rail => rail.railFit());

  // Deep links. #progetti opens "I miei progetti" on its first tab, #ricerca on
  // the Research tab, #lezioni on the Lessons tab; a target inside a closed disclosure opens it first. The
  // page scrolls once the opening animation has ended.
  const between = (value, low, high) => Math.max(low, Math.min(high, value));
  const offset = 76, bar = 64;
  let revealing = false;
  // A section the reader opens comes into view whole, title and all: under the header, with up to 12 px of air
  // when the screen has them.
  // A row of a project page moves the page only as far as its text needs, its title never under the
  // header.
  function frame(details) {
    const box = details.getBoundingClientRect();
    if (details.matches('.detail-fold')) return scrollY + Math.min(Math.max(0, box.bottom - innerHeight + 16), box.top - offset);
    return scrollY + box.top - bar - between(innerHeight - bar - box.height, 0, offset - bar);
  }
  // A row marked data-open-wide waits open where the page has the room.
  if (matchMedia('(min-width: 600px)').matches) document.querySelectorAll('[data-open-wide]').forEach(details => { details.open = true; });
  // Only an opening asked by the reader on the title row (a deep link scrolls on its own), once the
  // opening animation has ended and the section has its full height.
  for (const details of document.querySelectorAll('details.about, details.work, details.detail-fold')) {
    let asked = false;
    details.querySelector(':scope > summary').addEventListener('click', () => {
      asked = !revealing;
      if (details.open || !details.querySelector('.rail')) return;
      // The rails show or hide their arrows before the opening is measured, so it ends at its full height.
      details.open = true;
      fitRails(details);
      details.open = false;
    });
    details.addEventListener('toggle', () => {
      const go = () => scrollTo({ top: frame(details), behavior: reduced.matches ? 'auto' : 'smooth' });
      if (asked && details.open) Promise.all((details.getAnimations ? details.getAnimations() : []).map(animation => animation.finished)).then(go, go);
      asked = false;
    });
  }
  function reveal(hash, smooth) {
    let target;
    try { target = hash.length > 1 ? document.querySelector(hash) : null; } catch { return false; }
    if (!target) return false;
    const panel = target.closest('[role="tabpanel"]');
    const work = target.matches('details.work') ? target : null;
    const tab = panel ? document.getElementById(panel.getAttribute('aria-labelledby')) : work && work.querySelector('[role="tab"]');
    const details = target.matches('details') ? target : target.closest('details');
    if (!details) return false;
    if (tab) tab.click();
    // A target in "Su di me" (the certificates) brings its islet in first.
    const slide = target.closest('.about-row');
    const carousel = slide && slide.closest('.about-carousel');
    if (carousel && carousel.aboutGo) carousel.aboutGo(Array.from(carousel.querySelectorAll('.about-row')).indexOf(slide), false);
    const anchor = panel || target.closest('.about-content') ? details : target;
    function arrive() {
      const top = anchor === details ? frame(details) : anchor.getBoundingClientRect().top + scrollY - offset;
      scrollTo({ top, behavior: smooth && !reduced.matches ? 'smooth' : 'auto' });
      // The browser gives the focus to the panel its address names, and its ring would frame the whole panel.
      if (panel && document.activeElement === panel) panel.blur();
    }
    if (details.open) { fitRails(details); arrive(); return true; }
    revealing = true;
    details.querySelector(':scope > summary').click();
    revealing = false;
    const running = details.getAnimations ? details.getAnimations() : [];
    if (!details.open) details.open = true;
    Promise.all(running.map(animation => animation.finished)).then(arrive, arrive);
    return true;
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href*="#"]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.origin !== location.origin || link.pathname !== location.pathname || !link.hash) return;
    if (!reveal(link.hash, true)) return;
    event.preventDefault();
    if (link.hash !== location.hash) history.pushState(history.state, '', link.hash);
  });
  addEventListener('hashchange', () => reveal(location.hash, false));
  addEventListener('popstate', () => reveal(location.hash, false));
  // The browser also scrolls to the fragment once the page has loaded: arrive again after it.
  if (reveal(location.hash, false) && document.readyState !== 'complete') {
    addEventListener('load', () => setTimeout(() => reveal(location.hash, false)), { once: true });
  }
})();
