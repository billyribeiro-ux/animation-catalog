/**
 * FAQ accordion animated with CSS grid-template-rows. Each answer sits in a 0fr grid track
 * that transitions to 1fr, so the height eases smoothly whatever the content length; the
 * chevron shares the same curve and duration while it rotates half a turn. One item is open
 * at a time.
 */

const items = [...document.querySelectorAll('.faq-item')];

items.forEach((item) => {
  const head = item.querySelector('.faq-head');
  head.addEventListener('click', () => {
    const wasOpen = item.classList.contains('open');
    items.forEach((other) => {
      const open = other === item && !wasOpen;
      other.classList.toggle('open', open);
      other.querySelector('.faq-head').setAttribute('aria-expanded', String(open));
    });
  });
});

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.style.setProperty('--open-ms', '0ms');
}
