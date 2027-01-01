document.addEventListener('portfolio:languagechange', () => {
  const lang = document.documentElement.lang;
  for (const node of document.querySelectorAll('[data-text-it]')) {
    const text = node.getAttribute('data-text-' + lang);
    if (node.textContent !== text) node.textContent = text;
  }
  for (const image of document.querySelectorAll('img[data-alt-it]')) {
    const alt = image.getAttribute('data-alt-' + lang);
    if (image.alt !== alt) image.alt = alt;
  }
});
