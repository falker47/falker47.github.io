(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Header: on a phone the links open from the menu button.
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
    function select(current) {
      tabs.forEach((tab, i) => {
        tab.tabIndex = tab === current ? 0 : -1;
        tab.setAttribute('aria-selected', String(tab === current));
        panels[i].hidden = tab !== current;
      });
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
      picker.querySelectorAll('.picker-count').forEach(count => { count.hidden = count.dataset.group !== name; });
    }
    toggles.forEach(toggle => toggle.addEventListener('click', () => show(toggle.dataset.group)));
    picker.classList.add('picker-enhanced');
    show(toggles[0].dataset.group);
    bar.hidden = false;
  }

  // Rails: the arrows move by one card; touch and keyboard scroll natively. A rail that shows all its
  // cards hides the arrows and its "scorri" hint; the observer brings them back when it scrolls again
  // (a resize, or its category shown).
  for (const rail of document.querySelectorAll('.rail')) {
    const track = rail.querySelector('.rail-track');
    const steps = Array.from(rail.querySelectorAll('.rail-step'));
    const group = rail.closest('.picker-group');
    const hint = group && rail.closest('.picker').querySelector('.picker-count[data-group="' + group.dataset.group + '"] .scroll-hint');
    function update() {
      const end = track.scrollWidth - track.clientWidth - 2;
      if (!track.clientWidth) return;
      if (hint) hint.hidden = end <= 0;
      steps.forEach(step => {
        step.hidden = end <= 0;
        step.disabled = Number(step.dataset.step) < 0 ? track.scrollLeft <= 2 : track.scrollLeft >= end;
      });
    }
    steps.forEach(step => {
      step.addEventListener('click', () => {
        const card = track.querySelector('.card');
        const width = card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
        track.scrollBy({ left: Number(step.dataset.step) * width, behavior: reduced.matches ? 'auto' : 'smooth' });
      });
    });
    track.addEventListener('scroll', update, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
    rail.fit = update;
    update();
  }

  // "Su di me": one paragraph at a time. "Indietro" and "Avanti" move by one slide, a chapter opens
  // its paragraph, the arrow keys step while the focus is on the controls, touch scrolls natively.
  // Every slide is as tall as the tallest (CSS), so the controls never move.
  for (const carousel of document.querySelectorAll('.about-carousel')) {
    const track = carousel.firstElementChild, rows = Array.from(track.children), nav = track.nextElementSibling;
    const steps = nav.querySelectorAll('.about-step'), bars = Array.from(nav.querySelectorAll('.about-chapter'));
    const next = steps[1], last = rows.length - 1;
    let index = 0, width = 0;
    const left = i => rows[i].offsetLeft - rows[0].offsetLeft;
    // The chapters fill up to the open paragraph. "Indietro" stays focusable on the first one and does
    // nothing; on the last, "Avanti" becomes "I miei progetti".
    function sync(target) {
      index = Math.max(0, Math.min(last, target));
      bars.forEach((bar, i) => {
        bar.classList.toggle('on', i <= index);
        if (i === index) bar.setAttribute('aria-current', 'step'); else bar.removeAttribute('aria-current');
      });
      steps[0].setAttribute('aria-disabled', String(!index));
      next.querySelector('.about-step-next').hidden = index === last;
      next.querySelector('.about-step-end').hidden = index !== last;
      next.classList.toggle('about-step-out', index === last);
      nav.querySelector('.about-index').textContent = index + 1;
    }
    function go(next, smooth) {
      sync(next);
      track.scrollTo({ left: left(index), behavior: smooth && !reduced.matches ? 'smooth' : 'auto' });
    }
    track.addEventListener('scroll', () => {
      const next = left(1) && Math.round(track.scrollLeft / left(1));
      if (left(1) && next !== index) sync(next);
    }, { passive: true });
    steps[0].addEventListener('click', () => go(index - 1, true));
    next.addEventListener('click', () => {
      if (index < last) return go(index + 1, true);
      if (reveal('#progetti', true) && location.hash !== '#progetti') history.pushState(history.state, '', '#progetti');
    });
    bars.forEach((bar, i) => bar.addEventListener('click', () => go(i, true)));
    nav.addEventListener('keydown', event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      go(index + step, true);
      if (bars.includes(document.activeElement)) bars[index].focus();
    });
    // Focus on a link of another slide brings that slide in. The browser has already scrolled the
    // track to the link; once the track is realigned, the page scrolls to it instead.
    track.addEventListener('focusin', event => {
      go(rows.indexOf(event.target.closest('.about-row')), false);
      track.scrollTop = 0;
      event.target.scrollIntoView({ block: 'nearest' });
    });
    // A new width (a resize, the section opening) realigns the open slide.
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        if (track.clientWidth !== width && (width = track.clientWidth)) track.scrollLeft = left(index);
      }).observe(track);
    }
    carousel.aboutGo = go;
    carousel.classList.add('about-enhanced');
    nav.hidden = false;
    sync(0);
  }

  // The students' reviews under the tutoring figures move on every six seconds, one at a time, and
  // stop while the pointer or the focus is on them; with reduced motion they wait for a swipe. The
  // bar under them marks the open one.
  for (const track of document.querySelectorAll('.reviews-track')) {
    const bars = track.parentNode.querySelectorAll('.reviews-bar i');
    const section = track.closest('details');
    track.addEventListener('scroll', () => {
      const open = Math.round(track.scrollLeft / (track.clientWidth || 1));
      bars.forEach((bar, i) => bar.classList.toggle('on', i === open));
    }, { passive: true });
    let paused = false;
    ['pointerenter', 'focusin'].forEach(type => track.addEventListener(type, () => { paused = true; }));
    ['pointerleave', 'focusout'].forEach(type => track.addEventListener(type, () => { paused = false; }));
    setInterval(() => {
      if (paused || reduced.matches || !section.open) return;
      const next = track.scrollLeft + track.clientWidth;
      track.scrollTo({ left: next > track.scrollWidth - track.clientWidth + 2 ? 0 : next, behavior: 'smooth' });
    }, 6000);
  }

  // Certificates. The thumbnails sit inside the closed "Chi sono", where lazy images wait
  // until it opens. Start them once the page has loaded and the browser is idle, or as soon
  // as the reader points at, focuses or opens the summary. A card under the pointer or the focus
  // also fetches its full image for the viewer.
  const thumbnails = Array.from(document.querySelectorAll('.deck-card img'));
  let warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    thumbnails.forEach(image => { image.loading = 'eager'; });
  }
  const about = thumbnails.length ? thumbnails[0].closest('details') : null;
  if (about) {
    const summary = about.querySelector(':scope > summary');
    ['pointerenter', 'focus', 'touchstart', 'click'].forEach(type => summary.addEventListener(type, warm, { once: true, passive: true }));
    const saveData = navigator.connection && navigator.connection.saveData;
    // A second after the load event, when the browser is idle: the first screen is settled by then.
    const idle = () => setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 3000 }); else warm(); }, 1000);
    if (!saveData) {
      if (document.readyState === 'complete') idle();
      else addEventListener('load', idle, { once: true });
    }
  }
  const fetched = new Set();
  function preloadFull(card) {
    const src = card.dataset.full;
    if (!src || fetched.has(src)) return;
    fetched.add(src);
    const image = new Image();
    image.decoding = 'async';
    image.src = src;
  }

  // The caption beside the fan names the card under the pointer or the focus.
  for (const deck of document.querySelectorAll('.deck')) {
    const initial = deck.querySelector('.deck-default');
    const current = deck.querySelector('.deck-current');
    const [meta, title] = current.children;
    function name(card) {
      if (card) {
        meta.textContent = card.dataset.meta;
        title.textContent = card.dataset.title;
      }
      initial.hidden = Boolean(card);
      current.hidden = !card;
    }
    // The pointer picks the card from its slot in the fan, the strip of the card that the next
    // one leaves visible, not from the card on top: a raised card would otherwise keep the
    // pointer until it left, and moving to the right would feel stuck.
    const fan = deck.querySelector('.deck-fan');
    const cards = Array.from(deck.querySelectorAll('.deck-card'));
    let active = null;
    function activate(card) {
      if (card === active) return;
      if (active) active.removeAttribute('data-active');
      active = card;
      if (card) {
        card.setAttribute('data-active', '');
        preloadFull(card);
      }
      name(card || deck.querySelector('.deck-card:focus-visible'));
    }
    fan.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch' || cards.length < 2) return;
      if (!event.target.closest('.deck-card')) return activate(null);
      const x = event.clientX - fan.getBoundingClientRect().left - cards[0].offsetLeft;
      const step = cards[1].offsetLeft - cards[0].offsetLeft;
      activate(cards[Math.max(0, Math.min(cards.length - 1, Math.floor(x / step)))]);
    });
    fan.addEventListener('pointerleave', () => activate(null));
    deck.classList.add('deck-enhanced');
    for (const card of cards) {
      card.addEventListener('pointerenter', event => { if (event.pointerType === 'touch') preloadFull(card); });
      card.addEventListener('focus', () => { preloadFull(card); name(card); });
      card.addEventListener('blur', () => name(active));
    }
  }

  for (const viewer of document.querySelectorAll('.certificate-viewer')) {
    const cards = Array.from(document.querySelectorAll('.deck-card[data-viewer="' + viewer.id + '"]'));
    if (!cards.length || !viewer.showModal) continue;
    const stage = viewer.querySelector('.viewer-stage');
    const title = viewer.querySelector('h3');
    const index = viewer.querySelector('.viewer-index');
    const image = document.createElement('img');
    image.decoding = 'async';
    image.draggable = false;
    let current = 0, trigger = null, startX = null;
    function show(position) {
      current = (position + cards.length) % cards.length;
      const card = cards[current];
      title.textContent = card.dataset.title + ' - ' + card.dataset.meta.replace(' · ', ', ');
      index.textContent = String(current + 1);
      image.width = Number(card.dataset.width);
      image.height = Number(card.dataset.height);
      image.alt = card.querySelector('img').alt;
      image.src = card.dataset.full;
    }
    cards.forEach((card, position) => card.addEventListener('click', () => {
      trigger = card;
      show(position);
      stage.append(image);
      viewer.showModal();
    }));
    for (const step of viewer.querySelectorAll('.viewer-step[data-step]')) {
      step.addEventListener('click', () => show(current + Number(step.dataset.step)));
    }
    viewer.addEventListener('keydown', event => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!move) return;
      event.preventDefault();
      show(current + move);
    });
    stage.addEventListener('pointerdown', event => { startX = event.clientX; });
    stage.addEventListener('pointerup', event => {
      if (startX === null) return;
      const distance = event.clientX - startX;
      startX = null;
      if (Math.abs(distance) > 40) show(current + (distance < 0 ? 1 : -1));
    });
    stage.addEventListener('pointercancel', () => { startX = null; });
    // A click on the backdrop reaches the dialog element itself.
    viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
    viewer.addEventListener('close', () => { image.remove(); image.removeAttribute('src'); trigger?.focus(); });
    document.addEventListener('portfolio:languagechange', () => { if (viewer.open) image.alt = cards[current].querySelector('img').alt; });
  }

  // Deep links. #progetti opens "I miei progetti" on its first tab, #ricerca on
  // the Research tab; a target inside a closed disclosure opens it first. The
  // page scrolls once the opening animation has ended, 76 px below the top (the scroll padding of the page).
  const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), bar = 64;
  let revealing = false;
  // The arrows of the rails just shown come first: they make the section taller, and the observer would
  // add them after the opening has been measured, or after the scroll.
  const fitRails = details => details.querySelectorAll('.rail').forEach(rail => rail.fit());
  // A section the reader opens comes into view: its title 76 px below the top. "Su di me" shows the
  // whole slide and its controls: when the title does not fit with them (a phone), the carousel
  // takes the screen under the header, centred in what is left.
  // A row of a project page moves the page only as far as its text needs, its title never under the
  // header.
  function frame(details) {
    fitRails(details);
    const carousel = details.querySelector('.about-carousel');
    const room = innerHeight - bar;
    if (details.matches('.detail-fold')) {
      const box = details.getBoundingClientRect();
      return scrollY + Math.min(Math.max(0, box.bottom - innerHeight + 16), box.top - offset);
    }
    let top = details.getBoundingClientRect().top - offset;
    if (carousel && details.getBoundingClientRect().height > room - (offset - bar)) {
      const box = carousel.getBoundingClientRect();
      top = box.top - bar - Math.max(0, (room - box.height) / 2);
    }
    return top + scrollY;
  }
  // The hero of the home is elastic: it takes the height that the header, the two closed rows and the
  // footer leave. That height is also its minimum, computed without what the open sections add, so an
  // opening never moves the rows, whoever asks for it: the reader, a link or the browser itself (a link
  // to a text, a search in the page). It follows the screen (svh); the observer follows the rows and the
  // footer, which change with the width, the language and the size of the text.
  const band = document.querySelector('.hero-band');
  if (band) {
    const sections = Array.from(document.querySelectorAll('.home-sections > details'));
    const height = node => node.getBoundingClientRect().height;
    const hold = () => {
      const rest = sections.reduce((sum, details) => {
        const { paddingTop, paddingBottom, borderBottomWidth } = getComputedStyle(details);
        const closed = height(details.firstElementChild) + parseFloat(paddingTop) + parseFloat(paddingBottom) + parseFloat(borderBottomWidth);
        return sum - height(details) + closed;
      }, height(document.body) - height(band));
      band.style.minHeight = 'calc(100*var(--svh) - ' + rest + 'px)';
    };
    hold();
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(hold);
      document.querySelectorAll('.site-header, .home-sections > details > summary, .site-footer').forEach(node => observer.observe(node, { box: 'border-box' }));
    }
  }
  // Only an opening asked by the reader on the title row (a deep link scrolls on its own), once the
  // opening animation has ended and the section has its full height.
  for (const details of document.querySelectorAll('details.about, details.work, details.detail-fold')) {
    let asked = false;
    details.querySelector(':scope > summary').addEventListener('click', () => { asked = !revealing; });
    details.addEventListener('toggle', () => {
      const go = () => scrollTo({ top: frame(details), behavior: reduced.matches ? 'auto' : 'smooth' });
      if (asked && details.open) Promise.all((details.getAnimations ? details.getAnimations() : []).map(animation => animation.finished)).then(go, go);
      asked = false;
    });
  }
  function reveal(hash, smooth, keyboard) {
    let target;
    try { target = hash.length > 1 ? document.querySelector(hash) : null; } catch { return false; }
    if (!target) return false;
    const panel = target.closest('[role="tabpanel"]');
    const work = target.matches('details.work') ? target : null;
    const tab = panel ? document.getElementById(panel.getAttribute('aria-labelledby')) : work && work.querySelector('[role="tab"]');
    const details = target.matches('details') ? target : target.closest('details');
    if (!details) return false;
    if (tab) { tab.click(); fitRails(details); }
    // A target in "Su di me" (the certificates) brings its slide in first.
    const slide = target.closest('.about-row');
    const carousel = slide && slide.closest('.about-carousel');
    if (carousel && carousel.aboutGo) carousel.aboutGo(Array.from(slide.parentNode.children).indexOf(slide), false);
    const anchor = panel ? details : target;
    function arrive() {
      const top = anchor === details ? frame(details) : anchor.getBoundingClientRect().top + scrollY - offset;
      // The browser scrolls to the target of a link from outside too, before or after this: with this
      // margin, added to the scroll padding of the page, it stops in the same place.
      target.style.scrollMarginTop = target.getBoundingClientRect().top + scrollY - top - offset + 'px';
      scrollTo({ top, behavior: smooth && !reduced.matches ? 'smooth' : 'auto' });
      // From the keyboard the focus follows, so the next Tab goes on from there.
      if (keyboard) (tab || details.querySelector(':scope > summary')).focus({ preventScroll: true });
      // From outside the browser focuses the panel itself: without its ring around the whole tab, and
      // the next Tab still goes on from there.
      else if (document.activeElement === target) target.blur();
    }
    if (details.open && !details.hasAttribute('data-closing')) { arrive(); return true; }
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
    if (!reveal(link.hash, true, !event.detail)) return;
    event.preventDefault();
    if (link.hash !== location.hash) history.pushState(history.state, '', link.hash);
  });
  addEventListener('hashchange', () => reveal(location.hash, false));
  addEventListener('popstate', () => reveal(location.hash, false));
  // The browser may focus the panel after the script has arrived: until the first key or press on this
  // page, no focus on a panel comes from the reader.
  const unfocus = event => { if (event.target.matches('.work-panel')) event.target.blur(); };
  document.addEventListener('focusin', unfocus);
  ['keydown', 'pointerdown'].forEach(type => addEventListener(type, () => document.removeEventListener('focusin', unfocus), { once: true, capture: true }));
  // Arrive again once the page has loaded: the fonts and the pictures may have moved the target.
  if (reveal(location.hash, false) && document.readyState !== 'complete') {
    addEventListener('load', () => setTimeout(() => reveal(location.hash, false)), { once: true });
  }
})();
