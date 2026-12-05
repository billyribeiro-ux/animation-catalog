/**
 * Unread divider pin. The new-messages divider is sticky: it rides in the list, pins below
 * the app bar while the unread block streams past, and messages crossing above the fold
 * tick over to read, counting the badge down. When the scroll comes to rest the divider
 * settles with a small spring pulse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PIN_LINE = 76; // px below the top where the divider pins
const READ_LINE = 88; // a message whose bottom passes this line counts as read
const REST_MS = 220; // scroll idle before the settle pulse plays
const SETTLE_SCALE = 1.035; // how far the settle pulse lifts the pill
// ---------------------------------------------------------------------------------------------

const divider = document.querySelector('[data-divider]');
const countEl = document.querySelector('[data-count]');
const unreads = [...document.querySelectorAll('[data-unread-msg]')];
let unreadLeft = unreads.length;
let ticking = false;
let restTimer = 0;

function markRead(msg) {
  msg.dataset.done = '1';
  unreadLeft -= 1;
  countEl.textContent = String(unreadLeft);
  gsap.to(msg.querySelector('.dot'), { scale: 0, autoAlpha: 0, duration: 0.35, ease: 'power2.out' });
  gsap.to(msg.querySelector('.bubble'), { backgroundColor: '#ffffff', duration: 0.5, ease: 'power1.out' });
}

function settle() {
  gsap.fromTo(
    divider,
    { scale: 1, y: -4 },
    { scale: SETTLE_SCALE, y: 0, duration: 0.55, ease: 'back.out(2.2)', clearProps: 'transform' }
  );
}

function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    divider.classList.toggle('stuck', divider.getBoundingClientRect().top <= PIN_LINE + 1);
    unreads.forEach((msg) => {
      if (!msg.dataset.done && msg.getBoundingClientRect().bottom < READ_LINE) markRead(msg);
    });
    clearTimeout(restTimer);
    restTimer = setTimeout(settle, REST_MS);
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
