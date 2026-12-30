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

  // A result of the research on a small screen: the names of its three pages bring them in, and follow the finger.
  for (const names of document.querySelectorAll('.panel-nav')) {
    const pages = names.nextElementSibling, keys = Array.from(names.children);
    const left = i => pages.children[i].offsetLeft - pages.children[0].offsetLeft;
    const mark = () => {
      const at = Math.round(pages.scrollLeft / (left(1) || 1));
      keys.forEach((key, i) => { if (i === at) key.setAttribute('aria-current', 'true'); else key.removeAttribute('aria-current'); });
    };
    keys.forEach((key, i) => key.addEventListener('click', () => pages.scrollTo({ left: left(i), behavior: reduced.matches ? 'auto' : 'smooth' })));
    pages.addEventListener('scroll', mark, { passive: true });
    names.hidden = false;
    mark();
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
    track.addEventListener('scroll', update, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
    // The reviews go on by themselves every ten seconds while they are in view and nobody is on them, then start again.
    // An arrow or a swipe stops them for good.
    if (dots.length && !reduced.matches && 'IntersectionObserver' in window) {
      let timer, over = false, from = 0;
      const next = () => {
        if (over) return;
        const last = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
        track.scrollTo({ left: last ? 0 : track.scrollLeft + track.clientWidth, behavior: 'smooth' });
      };
      const seen = new IntersectionObserver(entries => {
        clearInterval(timer);
        if (entries[entries.length - 1].isIntersecting) timer = setInterval(next, 10000);
      }, { threshold: .5 });
      const stop = () => { seen.disconnect(); clearInterval(timer); };
      seen.observe(track);
      ['pointerenter', 'focusin'].forEach(type => rail.addEventListener(type, () => { over = true; }));
      ['pointerleave', 'focusout'].forEach(type => rail.addEventListener(type, () => { over = false; }));
      steps.forEach(step => step.addEventListener('click', stop));
      track.addEventListener('touchstart', () => { from = track.scrollLeft; }, { passive: true });
      ['touchend', 'touchcancel'].forEach(type => track.addEventListener(type, () => { if (Math.abs(track.scrollLeft - from) > 8) stop(); }));
    }
    rail.railFit = update;
    update();
  }
  const fitRails = details => details.querySelectorAll('.rail').forEach(rail => rail.railFit());

  // "Su di me": a journey through six islets. The camera moves along a way in the sky, the little man
  // leads it from stone to stone, and the words of the islet he stands on come beside it. The path under
  // them, the arrow keys, a click on an islet and a finger all move the same camera.
  const between = (value, low, high) => Math.max(low, Math.min(high, value));
  for (const trip of document.querySelectorAll('.about-carousel')) {
    const stage = trip.querySelector('.about-rows'), world = trip.querySelector('.trip-world'), nav = trip.querySelector('.about-nav');
    const rows = Array.from(stage.querySelectorAll('.about-row')), stops = Array.from(nav.querySelectorAll('.about-chapter')), last = rows.length - 1;
    const walker = world.querySelector('.trip-walker'), body = walker.querySelector('img'), shade = walker.querySelector('i'), home = stage.querySelector('.islet-home');
    const isles = rows.map(row => row.querySelector('.islet')).concat(home).map((el, i) => ({ el, i, img: el.querySelector('img'), feet: (el.dataset.feet || '').split(' ').map(Number), set: (el.dataset.set || '0 0').split(' ').map(Number) }));
    const stature = i => isles[between(i, 0, last)].feet[2] || 1;
    // Four stones to walk on between an islet and the next, cut from two.
    const rocks = Array.from(world.querySelectorAll('.stone')), stones = [];
    rows.forEach((row, gap) => [.5, .63, .75, .86].forEach((at, k) => {
      const el = rocks[(gap + k) % 2].cloneNode();
      world.prepend(el);
      stones.push({ el, at: gap + at, lift: .3 - .02 * (k % 2) });
    }));
    rocks.forEach(el => el.remove());
    // The way seen from the camera: across, down and the size of an islet by its distance in stops, from the one just left.
    const wide = { x: [.3, .6, .91, .84, .925, .86, .84], y: [1.9, .985, .56, .225, .115, .05, .03], s: [2.1, 1, .355, .19, .1, .05, .03] };
    const tall = { x: [-.25, .385, .86, .71, .9, .8, .8], y: [1.7, 1, .72, .27, .13, .08, .05], s: [1.9, 1, .33, .17, .1, .05, .03] };
    // On a tablet on its side the words take half of the width: the open islet stands farther right.
    const flat = { x: [.35, .66, .91, .84, .925, .86, .84], y: wide.y, s: wide.s };
    let way = wide, width = 0, height = 0, left = 0, unit = 1, zoom = 1, open = 0, camera = 0, man = 0, run = 0;
    // The sky above the words of each stop, and the width of an islet in it.
    let rooms = [1], girth = () => 1;
    function place(list, u) {
      const p = between(u + 1, 0, list.length - 1.001), i = Math.floor(p), t = p - i, at = n => list[between(n, 0, list.length - 1)];
      const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    }
    function spot(u) {
      const p = between(u + 1, 0, way.s.length - 1.001), i = Math.floor(p), t = p - i;
      return { x: place(way.x, u) * width, y: place(way.y, u) * height, s: zoom * Math.exp(Math.log(way.s[i]) * (1 - t) + Math.log(way.s[i + 1]) * t) };
    }
    const show = (el, shown) => { el.style.visibility = shown ? 'visible' : 'hidden'; return shown; };
    const footing = i => { const isle = isles[between(i, 0, last)]; return [(isle.feet[0] - .5 + isle.set[0]) * isle.w, (isle.feet[1] - 1) * isle.h + isle.set[1] * isle.w]; };
    const px = (x, y) => 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) ';
    function draw() {
      const stop = Math.floor(camera), next = Math.min(stop + 1, last);
      height = rooms[stop] + (rooms[next] - rooms[stop]) * (camera - stop);
      zoom = girth(height) / Math.max(...rooms.map(girth));
      for (const isle of isles) {
        const u = isle.i - camera, p = spot(u);
        if (!show(isle.el, u > -.75 && u < 3.6)) continue;
        isle.el.style.transform = px(left + p.x + isle.w * (isle.set[0] * p.s - .5), p.y + isle.w * isle.set[1] * p.s - isle.h) + 'scale(' + p.s + ')';
        isle.el.style.opacity = u < 0 ? between(1 + u * 1.7, 0, 1) : between(1.12 - Math.max(0, u - 1) * .22, 0, 1) * between((3.6 - u) * 2, 0, 1);
        isle.el.style.setProperty('--far', between(u, 0, 1));
      }
      for (const stone of stones) {
        const u = stone.at - camera, p = spot(u);
        if (!show(stone.el, u > -.4 && u < 2.6)) continue;
        stone.el.style.transform = px(p.x, p.y - unit * stone.lift * p.s) + 'translate(-50%,-50%) scale(' + Math.min(p.s * 1.15, stone.most) + ')';
        stone.el.style.opacity = u < 0 ? between(1 + u * 3, 0, 1) : between(1.3 - u * .4, 0, 1);
      }
      const p = spot(man - camera), i = Math.floor(man), t = man - i, a = footing(i), b = footing(i + 1), k = t * t * (3 - 2 * t);
      const size = stature(i) + (stature(i + 1) - stature(i)) * k;
      walker.style.transform = px(p.x + (a[0] + (b[0] - a[0]) * k) * p.s, p.y + (a[1] + (b[1] - a[1]) * k) * p.s) + 'translate(-50%,-100%) scale(' + p.s * size + ')';
      // The islets float in two turns, every other one: he follows the one under his feet, or both on the way.
      const odd = (i % 2 ? 1 - k : k) / size;
      walker.style.setProperty('--even', 1 / size - odd);
      walker.style.setProperty('--odd', odd);
      body.style.translate = '0 ' + -Math.abs(Math.sin(Math.PI * 4 * t)) * .13 * unit + 'px';
      shade.style.opacity = between(1 - Math.min(t, 1 - t) * 9, 0, 1);
      nav.style.setProperty('--open', camera);
      stage.style.setProperty('--zoom', zoom);
    }
    function measure() {
      if (!stage.clientWidth) return;
      left = -stage.getBoundingClientRect().left;
      width = document.documentElement.clientWidth;
      const large = matchMedia('(min-width: 1100px), (min-width: 900px) and (min-aspect-ratio: 5/4)').matches;
      way = !large ? tall : width < 1100 ? flat : wide;
      // Beside the words the sky is as tall as the stage; above them it is as tall as they leave it, stop by stop.
      rooms = rows.map(row => large ? stage.clientHeight : row.querySelector('.about-text').offsetTop);
      girth = large ? room => Math.min(width * (way === flat ? .36 : .42), room * .96, 720) : room => Math.min(width * .66, room * 1.04);
      stage.style.setProperty('--iw', Math.max(...rooms.map(girth)) + 'px');
      world.style.left = left + 'px';
      world.style.width = width + 'px';
      isles.forEach(isle => { isle.w = isle.el.offsetWidth; isle.h = isle.img.offsetHeight; });
      // A stone that passes by never grows beyond its drawing.
      stones.forEach(stone => { stone.most = stone.el.getAttribute('width') / (stone.el.offsetWidth + 1); });
      unit = isles[0].w;
      draw();
    }
    function mark() {
      rows.forEach((row, i) => row.classList.toggle('on', i === open));
      stops.forEach((stop, i) => { if (i === open) stop.setAttribute('aria-current', 'step'); else stop.removeAttribute('aria-current'); });
      isles.forEach(isle => { isle.el.classList.toggle('next', isle.i === open + 1); if (isle.el !== home) isle.el.querySelectorAll('.islet-on').forEach(on => { on.inert = isle.i !== open; }); });
      nav.querySelector('.about-index').textContent = open + 1;
    }
    const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
    // The little man sets off first; the camera follows and catches him on the next islet.
    function go(target, smooth) {
      const index = between(target, 0, last), fromCamera = camera, fromMan = man, far = Math.max(Math.abs(index - camera), Math.abs(index - man)), id = ++run;
      open = index;
      walker.classList.toggle('back', index < fromMan);
      mark();
      if (!smooth || reduced.matches || !far) { camera = man = index; walker.classList.remove('back'); draw(); return; }
      const start = performance.now(), time = 1150 + 260 * far;
      (function step(now) {
        if (id !== run) return;
        const t = between((now - start) / time, 0, 1);
        man = fromMan + (index - fromMan) * ease(between(t / .86, 0, 1));
        camera = fromCamera + (index - fromCamera) * ease(between((t - .1) / .9, 0, 1));
        if (t === 1) walker.classList.remove('back'); else requestAnimationFrame(step);
        draw();
      })(start);
    }
    stops.forEach((stop, i) => stop.addEventListener('click', () => go(i, true)));
    isles.forEach(isle => { if (isle.el !== home) isle.el.addEventListener('click', () => { if (isle.i !== open) go(isle.i, true); }); });
    trip.addEventListener('keydown', event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step || event.altKey || event.ctrlKey || event.metaKey || event.target.closest('.reviews-track')) return;
      event.preventDefault();
      go(open + step, true);
      if (stops.includes(document.activeElement)) stops[open].focus();
    });
    // A finger draws the camera along the way; letting go lands on the nearest islet.
    let touch = null;
    trip.addEventListener('touchstart', event => {
      const one = event.touches.length === 1 && !event.target.closest('.reviews-track, .deck') && event.touches[0];
      touch = one ? { x: one.clientX, y: one.clientY, camera, moved: false } : null;
    }, { passive: true });
    trip.addEventListener('touchmove', event => {
      if (!touch) return;
      const dx = event.touches[0].clientX - touch.x, dy = event.touches[0].clientY - touch.y;
      if (!touch.moved) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { touch = null; return; }
        if (Math.abs(dx) < 12) return;
        touch.moved = true;
        run++;
      }
      camera = man = between(touch.camera - dx / (width * .9), 0, last);
      draw();
    }, { passive: true });
    trip.addEventListener('touchend', event => {
      if (touch && touch.moved) {
        const dx = event.changedTouches[0].clientX - touch.x, base = Math.round(touch.camera);
        go(Math.abs(dx) > 44 ? base - Math.sign(dx) : base, true);
      }
      touch = null;
    }, { passive: true });
    trip.addEventListener('dragstart', event => event.preventDefault());
    trip.aboutGo = go;
    trip.classList.add('about-enhanced');
    [nav, world, home].forEach(el => { el.hidden = false; });
    mark();
    // The section opens, the window changes: the sky is measured again.
    if ('ResizeObserver' in window) {
      const watch = new ResizeObserver(measure);
      watch.observe(stage);
      rows.forEach(row => watch.observe(row.querySelector('.about-text')));
    }
    addEventListener('resize', measure);
    trip.querySelectorAll('.islet img').forEach(image => image.addEventListener('load', measure, { once: true }));
    measure();
  }

  // The students' reviews under the tutoring figures move on every six seconds, one at a time, and
  // stop while the pointer or the focus is on them; with reduced motion they wait for a swipe. The
  // bar under them marks the open one.
  for (const track of document.querySelectorAll('.reviews-track')) {
    const bars = track.parentNode.querySelectorAll('.reviews-bar i');
    // From 1200 px two excerpts are in view: the track moves by one, the bar marks both.
    const step = () => track.children[1].offsetLeft - track.children[0].offsetLeft || 1;
    const mark = () => {
      const open = Math.round(track.scrollLeft / step()), seen = Math.max(1, Math.round(track.clientWidth / step()));
      bars.forEach((bar, i) => bar.classList.toggle('on', i >= open && i < open + seen));
    };
    track.addEventListener('scroll', mark, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(mark).observe(track);
    let paused = false;
    ['pointerenter', 'focusin'].forEach(type => track.addEventListener(type, () => { paused = true; }));
    ['pointerleave', 'focusout'].forEach(type => track.addEventListener(type, () => { paused = false; }));
    setInterval(() => {
      if (paused || reduced.matches || !track.clientWidth) return;
      const next = track.scrollLeft + step();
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
    // The islets wait for the reader to point at the title.
    const early = () => { warm(); about.querySelectorAll('.about-rows img').forEach(image => { image.loading = 'eager'; }); };
    ['pointerenter', 'focus', 'touchstart', 'click'].forEach(type => summary.addEventListener(type, early, { once: true, passive: true }));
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

  // A card's name for a screen reader is its title, who issued it and the year: the last two are its caption.
  const meta = card => card.getAttribute('aria-label').slice(card.dataset.title.length + 2).replace(/, (\d+)$/, ' · $1');
  // The ring of the certificates: one at a time comes to the front, every three seconds while its islet is open and
  // nobody touches it. The pointer or a finger that runs over the cards turns them, the words name the one in
  // front and a click enlarges it.
  for (const deck of document.querySelectorAll('.deck')) {
    const ring = deck.querySelector('.deck-ring'), items = Array.from(ring.children), cards = items.map(item => item.firstElementChild), row = deck.closest('.about-row');
    const button = row && row.querySelector('.fact-front');
    let place = 0, front = 0, held = false, from = null, wait = 0, speed = 0, goal = 0, frame = 0, last = 0;
    // The ring turns on without end: `place` counts the steps, also in part while it runs, and `front` is the
    // card they lead to.
    function turn(to) {
      place = to;
      const whole = Math.round(to), next = (whole % items.length + items.length) % items.length;
      ring.style.setProperty('--p', reduced.matches ? whole : place);
      if (next === front && items[front].hasAttribute('data-front')) return;
      front = next;
      items.forEach((item, i) => item.toggleAttribute('data-front', i === front));
      if (!button) return;
      button.querySelector('.front-title').textContent = cards[front].dataset.title;
      button.querySelector('.front-meta').textContent = meta(cards[front]);
    }
    // `speed`, in cards a second, follows `goal`; once both are spent the ring settles on the nearest card.
    function run(now) {
      const time = Math.min(.05, (now - last) / 1000);
      last = now;
      speed += (goal - speed) * Math.min(1, time * (goal ? 7 : 4));
      if (goal || Math.abs(speed) > .6) {
        turn(place + speed * time);
        frame = requestAnimationFrame(run);
      } else settle();
    }
    function start() {
      if (frame) return;
      ring.style.setProperty('--pace', '0s');
      last = performance.now();
      frame = requestAnimationFrame(run);
    }
    function settle() {
      cancelAnimationFrame(frame);
      frame = speed = goal = 0;
      ring.style.setProperty('--pace', '.4s');
      turn(Math.round(place));
      clearTimeout(wait);
      wait = setTimeout(() => preloadFull(cards[front]), 250);
    }
    // A mouse at a side of the ring keeps it turning, the faster the farther from the middle; in the middle it stops.
    function steer(x) {
      const box = ring.getBoundingClientRect(), side = (x - box.left - box.width / 2) / box.width * 2, far = Math.min(1, Math.abs(side)) - .24;
      goal = far > 0 ? Math.sign(side) * (1.4 + 7 * far) : 0;
      if (goal) start();
      else if (frame) settle();
    }
    // A finger drags the card in front, and a flick leaves the ring turning.
    function drag(x) {
      const now = performance.now(), step = ring.offsetHeight * .26;
      if (from) {
        const moved = (from.x - x) / step;
        speed = speed * .5 + moved / Math.max(.008, (now - from.now) / 1000) * .5;
        turn(place + moved);
      }
      from = { x, now };
    }
    function free() {
      held = false;
      from = null;
      goal = 0;
      speed = Math.max(-16, Math.min(16, speed));
      if (!frame) start();
    }
    deck.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') { held = true; steer(event.clientX); } });
    deck.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { held = false; if (frame) settle(); } });
    deck.addEventListener('touchstart', event => {
      cancelAnimationFrame(frame);
      frame = speed = goal = 0;
      held = true;
      ring.style.setProperty('--pace', '0s');
      drag(event.touches[0].clientX);
    }, { passive: true });
    deck.addEventListener('touchmove', event => drag(event.touches[0].clientX), { passive: true });
    ['touchend', 'touchcancel'].forEach(type => deck.addEventListener(type, () => { if (from && performance.now() - from.now > 90) speed = 0; free(); }, { passive: true }));
    cards.forEach((card, i) => card.addEventListener('focus', () => { preloadFull(card); if (card.matches(':focus-visible')) { settle(); turn(place + (i - front + items.length * 1.5) % items.length - items.length / 2); } }));
    [ring, button].filter(Boolean).forEach(area => {
      area.addEventListener('focusin', () => { held = true; });
      area.addEventListener('focusout', () => { held = false; });
    });
    // While the ring turns under the pointer, a click is for the card the words name.
    deck.addEventListener('click', event => {
      if (!event.detail || cards[front].contains(event.target)) return;
      event.stopPropagation();
      cards[front].click();
    }, true);
    if (button) {
      button.addEventListener('pointerenter', () => { held = true; });
      button.addEventListener('pointerleave', () => { held = false; });
      button.addEventListener('click', () => cards[front].click());
    }
    setInterval(() => {
      if (!held && !reduced.matches && row && row.classList.contains('on') && deck.clientWidth && !frame && !document.querySelector('dialog[open]')) { ring.style.setProperty('--pace', '.8s'); turn(place + 1); }
    }, 3000);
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
      title.textContent = card.dataset.title + ' - ' + meta(card).replace(' · ', ', ');
      index.textContent = String(current + 1);
      image.width = Number(card.dataset.width);
      image.height = Number(card.dataset.height);
      image.alt = card.querySelector('img').alt;
      image.src = card.dataset.full;
    }
    cards.forEach(card => { card.setAttribute('aria-haspopup', 'dialog'); card.setAttribute('aria-controls', viewer.id); });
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
  // the Research tab, #lezioni on the Lessons tab; a target inside a closed disclosure opens it first. The
  // page scrolls once the opening animation has ended.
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
