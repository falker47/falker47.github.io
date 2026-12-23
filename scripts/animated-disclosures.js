// Smoothly expand and collapse shared native disclosures, with a native fallback.
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  document.querySelectorAll('details.about, details.work, details.disclosure').forEach(details => {
    const summary = details.querySelector(':scope > summary');
    if (!summary || typeof details.animate !== 'function') return;

    let animation = null;
    let expanded = details.open;
    // While it closes the section is still open for the browser: data-closing tells a link to open it again.
    const settle = () => {
      animation = null;
      details.style.overflow = '';
      details.removeAttribute('data-closing');
    };

    summary.addEventListener('click', event => {
      if (reducedMotion.matches) {
        if (animation) {
          animation.cancel();
          settle();
          details.open = expanded;
        }
        expanded = !details.open; // Let the native summary click toggle it.
        return;
      }

      event.preventDefault();
      const opening = !(animation ? expanded : details.open);
      const startHeight = details.getBoundingClientRect().height;
      if (animation) animation.cancel();

      // Measure both natural heights within one event, before the browser paints.
      details.open = false;
      const closedHeight = details.getBoundingClientRect().height;
      details.open = true;
      const openHeight = details.getBoundingClientRect().height;

      expanded = opening;
      details.style.overflow = 'clip';
      details.toggleAttribute('data-closing', !opening);
      const current = details.animate([
        { height: startHeight + 'px' },
        { height: (opening ? openHeight : closedHeight) + 'px' },
      ], { duration: 350, easing: 'cubic-bezier(.22,.7,.28,1)' });
      animation = current;

      current.addEventListener('finish', () => {
        if (animation !== current) return;
        details.open = expanded;
        settle();
      }, { once: true });
      current.addEventListener('cancel', () => { if (animation === current) settle(); }, { once: true });
    });

    reducedMotion.addEventListener('change', () => {
      if (!reducedMotion.matches || !animation) return;
      animation.cancel();
      settle();
      details.open = expanded;
    });
  });
})();
