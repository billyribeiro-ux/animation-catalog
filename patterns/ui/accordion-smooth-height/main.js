/**
 * Accordion with an animated height. Opening grows a panel from zero to the height of its
 * content and closing shrinks it back; both run on the same curve, so opening one item while
 * another closes keeps the list below almost still. Only one panel is open at a time.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.55; // seconds for a panel to open or close
const EASE = 'power3.inOut';
const FADE_DELAY = 0.12; // seconds before the opening content starts to fade in
const FADE = 0.4; // seconds for the content to fade in or out
const RISE = 8; // px the opening content rises as it fades in
// ---------------------------------------------------------------------------------------------

const items = gsap.utils.toArray('[data-item]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const time = (seconds) => (reduced ? 0 : seconds);
let open = items.find((item) => item.querySelector('[data-trigger]').getAttribute('aria-expanded') === 'true');

function expand(item) {
  const panel = item.querySelector('[data-panel]');
  const body = panel.firstElementChild;
  panel.hidden = false;
  gsap.killTweensOf([panel, body]);
  // A panel reopened mid-close keeps the height it had; a fresh one starts from nothing.
  gsap.fromTo(
    panel,
    { height: panel.style.height || 0, overflow: 'hidden' },
    {
      height: 'auto',
      duration: time(DURATION),
      ease: EASE,
      onComplete: () => gsap.set(panel, { clearProps: 'height,overflow' }),
    },
  );
  gsap.fromTo(
    body,
    { autoAlpha: 0, y: RISE },
    { autoAlpha: 1, y: 0, duration: time(FADE), ease: 'power2.out', delay: time(FADE_DELAY) },
  );
}

function collapse(item) {
  const panel = item.querySelector('[data-panel]');
  const body = panel.firstElementChild;
  gsap.killTweensOf([panel, body]);
  gsap.to(body, { autoAlpha: 0, duration: time(FADE * 0.5), ease: 'power1.in' });
  gsap.to(panel, {
    height: 0,
    overflow: 'hidden',
    duration: time(DURATION),
    ease: EASE,
    onComplete: () => {
      panel.hidden = true;
      gsap.set(panel, { clearProps: 'height,overflow' });
    },
  });
}

function setState(item, isOpen) {
  item.classList.toggle('is-open', isOpen);
  item.querySelector('[data-trigger]').setAttribute('aria-expanded', String(isOpen));
}

items.forEach((item) => {
  item.querySelector('[data-trigger]').addEventListener('click', () => {
    const wasOpen = open === item;
    if (open && open !== item) {
      collapse(open);
      setState(open, false);
    }
    if (wasOpen) {
      collapse(item);
      setState(item, false);
      open = null;
    } else {
      expand(item);
      setState(item, true);
      open = item;
    }
  });
});
