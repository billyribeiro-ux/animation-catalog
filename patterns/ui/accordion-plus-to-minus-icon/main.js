/**
 * Editorial index accordion. The plus mark is two bars: opening rotates the whole mark half a
 * turn while the vertical bar folds 90 degrees flat onto the horizontal one, so the icon
 * becomes a minus in the same motion that opens the entry. Panels ease through the same
 * grid-template-rows trick as the icon, on one shared curve. One entry is open at a time.
 */

const entries = [...document.querySelectorAll('.entry')];

entries.forEach((entry) => {
  const head = entry.querySelector('.entry-head');
  head.addEventListener('click', () => {
    const wasOpen = entry.classList.contains('open');
    entries.forEach((other) => {
      const open = other === entry && !wasOpen;
      other.classList.toggle('open', open);
      other.querySelector('.entry-head').setAttribute('aria-expanded', String(open));
    });
  });
});

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.style.setProperty('--morph-ms', '0ms');
}
