/**
 * Shared-line continuity. Every layer of the page — colour wash, artwork, copy, ghost folio
 * numeral — swaps out in layered, staggered moves while a single headline line stays pinned
 * mid-screen, breathing once as each page passes beneath it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXIT_TIME = 0.5; // seconds a leaving layer takes to clear
const ENTER_TIME = 0.7; // seconds an arriving layer takes to settle
const STAGGER = 0.1; // seconds between the arriving layers
const PIN_BREATH = 1.02; // scale the pinned line reaches as the page swaps
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const pin = document.querySelector('[data-pin]');
const rule = document.querySelector('[data-rule]');
const nowEl = document.querySelector('[data-now]');
const pad = (n) => String(n).padStart(2, '0');

let idx = 0;
let busy = false;
gsap.set(slides[0], { autoAlpha: 1 });
gsap.set(slides.slice(1), { autoAlpha: 0 });

function swap(dir) {
  if (busy) return;
  busy = true;
  const next = (idx + dir + slides.length) % slides.length;
  const cur = slides[idx];
  const nxt = slides[next];
  const d = dir; // next moves layers up and left; prev reverses the sign

  gsap.timeline({ onComplete: () => { busy = false; } })
    .to(cur.querySelector('.wash'), { autoAlpha: 0, duration: EXIT_TIME, ease: 'power2.inOut' }, 0)
    .to(cur.querySelector('.art'), { xPercent: -16 * d, yPercent: -10 * d, rotation: -2 * d, autoAlpha: 0, duration: EXIT_TIME, ease: 'power2.in' }, 0)
    .to(cur.querySelector('.copy'), { y: 60 * d, autoAlpha: 0, duration: EXIT_TIME - 0.05, ease: 'power2.in' }, 0.05)
    .to(cur.querySelector('.num'), { yPercent: -35 * d, autoAlpha: 0, duration: EXIT_TIME, ease: 'power2.in' }, 0)
    .set(cur, { autoAlpha: 0 })
    .set(nxt, { autoAlpha: 1 }, EXIT_TIME - 0.05)
    .fromTo(nxt.querySelector('.wash'), { autoAlpha: 0 }, { autoAlpha: 1, duration: ENTER_TIME - 0.25, ease: 'power2.inOut' }, EXIT_TIME - 0.05)
    .fromTo(nxt.querySelector('.art'), { xPercent: 16 * d, yPercent: 10 * d, rotation: 2 * d, autoAlpha: 0 }, { xPercent: 0, yPercent: 0, rotation: 0, autoAlpha: 1, duration: ENTER_TIME, ease: 'power3.out' }, EXIT_TIME)
    .fromTo(nxt.querySelector('.num'), { yPercent: 35 * d, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: ENTER_TIME - 0.05, ease: 'power3.out' }, EXIT_TIME)
    .fromTo(nxt.querySelector('.copy'), { y: -60 * d, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: ENTER_TIME - STAGGER, ease: 'power3.out' }, EXIT_TIME + STAGGER);

  // The pinned line only breathes; its rule redraws as a quiet handshake with each page.
  gsap.to(pin, { scale: PIN_BREATH, duration: 0.42, yoyo: true, repeat: 1, ease: 'sine.inOut' });
  gsap.fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: 'power3.out', delay: 0.3 });

  nowEl.textContent = pad(next + 1);
  gsap.fromTo(nowEl, { yPercent: 70, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.4, ease: 'power3.out' });
  idx = next;
}

document.querySelector('[data-next]').addEventListener('click', () => swap(1));
document.querySelector('[data-prev]').addEventListener('click', () => swap(-1));
