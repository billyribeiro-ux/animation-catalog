/**
 * Accordion FAQ Smooth.
 * Toggles editorial FAQ items with native CSS grid-template-rows (0fr to 1fr) height
 * transitions and synchronized rotating plus-to-minus icons.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EXCLUSIVE = true; // close other open rows when expanding a new one
const DURATION_SEC = 1.45; // transition duration synced to the CSS custom property
// ---------------------------------------------------------------------------------------------

document.documentElement.style.setProperty('--faq-duration', `${DURATION_SEC}s`);

const items = [...document.querySelectorAll('[data-faq-item]')];

function setRowOpen(item, open) {
  item.classList.toggle('is-open', open);
  const trigger = item.querySelector('[data-faq-trigger]');
  trigger.setAttribute('aria-expanded', String(open));
}

items.forEach((item) => {
  const trigger = item.querySelector('[data-faq-trigger]');
  trigger.addEventListener('click', () => {
    const willOpen = !item.classList.contains('is-open');
    if (EXCLUSIVE && willOpen) {
      items.forEach((other) => {
        if (other !== item) setRowOpen(other, false);
      });
    }
    setRowOpen(item, willOpen);
  });
});
