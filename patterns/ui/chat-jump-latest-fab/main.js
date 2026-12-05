/**
 * Jump-to-latest pill. The pill springs in whenever the thread is not at its newest message
 * (it plays its pop here because the page opens scrolled up into history), fades out near
 * the bottom, and on click glides the thread down to the latest messages while their unread
 * dots clear and the count chip drains.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const NEAR_BOTTOM = 90; // px from the bottom where the pill hides
const GLIDE = 1.6; // seconds for the jump to the latest message
const POP = 'back.out(1.8)'; // spring used when the pill pops in
// ---------------------------------------------------------------------------------------------

const pill = document.querySelector('.jump-pill');
const badge = pill.querySelector('.n');
const fresh = [...document.querySelectorAll('.msg.fresh')];
let unreadLeft = fresh.length;
let shown = false;

gsap.set(pill, { autoAlpha: 0, y: 26, scale: 0.5 });

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

function setShow(next) {
  if (next === shown) return;
  shown = next;
  gsap.to(pill, {
    autoAlpha: next ? 1 : 0,
    y: next ? 0 : 26,
    scale: next ? 1 : 0.5,
    duration: next ? 0.55 : 0.28,
    ease: next ? POP : 'back.in(1.6)',
    overwrite: 'auto',
  });
}

function onScroll() {
  setShow(window.scrollY < maxScroll() - NEAR_BOTTOM);
  fresh.forEach((msg) => {
    if (msg.dataset.done || msg.getBoundingClientRect().top > window.innerHeight - 40) return;
    msg.dataset.done = '1';
    unreadLeft -= 1;
    gsap.to(msg.querySelector('.freshdot'), { scale: 0, autoAlpha: 0, duration: 0.4, ease: 'power2.out' });
    if (unreadLeft > 0) badge.textContent = String(unreadLeft);
    else gsap.to(badge, { autoAlpha: 0, scale: 0, duration: 0.3, ease: 'back.in(1.5)' });
  });
}

pill.addEventListener('click', () => {
  const proxy = { y: window.scrollY };
  gsap.to(proxy, {
    y: maxScroll(),
    duration: GLIDE,
    ease: 'power2.inOut',
    onUpdate: () => window.scrollTo(0, proxy.y),
  });
});

window.addEventListener('scroll', onScroll, { passive: true });
onScroll();
