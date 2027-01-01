(() => {
  'use strict';
  // The flags lead to the other edition of the page: they keep the place in it, and the choice is remembered.
  for (const flag of document.querySelectorAll('.language a')) flag.addEventListener('click', event => {
    try { localStorage.setItem('nexus-language', flag.hreflang); } catch { }
    if (flag.hasAttribute('aria-current')) event.preventDefault();
    else flag.hash = location.hash;
  });
})();
