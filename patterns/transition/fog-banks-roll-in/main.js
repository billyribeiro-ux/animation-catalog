/**
 * Fog banks roll in. Clicking a destination link sends seven soft fog banks rolling across
 * the viewport from alternating sides; at peak coverage the outgoing view is swapped for the
 * incoming one, then the banks thin out and settle on the new view while its content drifts
 * up through the last of the fog.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP_AT = 1.08; // seconds into the sweep when the view underneath swaps
const BANK_ALPHA = 0.96; // peak opacity of a fog bank
const VEIL_ALPHA = 0.5; // peak opacity of the overall mist veil
const SETTLE_T = 0.7; // seconds the new view's content takes to drift up
// ---------------------------------------------------------------------------------------------

const BANKS = [
  { top: 2, h: 52, dur: 1.7, delay: 0.0 },
  { top: 18, h: 64, dur: 1.55, delay: 0.12 },
  { top: 34, h: 72, dur: 1.8, delay: 0.22 },
  { top: 50, h: 58, dur: 1.6, delay: 0.3 },
  { top: 62, h: 66, dur: 1.75, delay: 0.4 },
  { top: 26, h: 84, dur: 1.5, delay: 0.52 },
  { top: 44, h: 48, dur: 1.65, delay: 0.62 },
];

const fog = document.querySelector('.fog');
const veil = document.querySelector('[data-veil]');
const views = [...document.querySelectorAll('.view')];
const links = [...document.querySelectorAll('.fog-link')];
const viewItems = views.map((view) => [...view.querySelectorAll('[data-item]')]);

const bankEls = BANKS.map((cfg) => {
  const bank = document.createElement('div');
  bank.className = 'bank';
  bank.style.top = cfg.top + 'vh';
  bank.style.height = cfg.h + 'vh';
  fog.appendChild(bank);
  return bank;
});

views.forEach((view, i) => {
  if (i > 0) gsap.set(view, { autoAlpha: 0 });
});

let current = 0;
let busy = false;

function show(to) {
  views.forEach((view, i) => gsap.set(view, { autoAlpha: i === to ? 1 : 0 }));
  current = to;
  links.forEach((link) => link.classList.toggle('active', Number(link.dataset.view) === to));
  gsap.fromTo(
    viewItems[to],
    { y: 24, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: SETTLE_T, ease: 'power2.out', stagger: 0.06 }
  );
}

function sweep(to) {
  if (busy || to === current) return;
  busy = true;
  const fromLeft = to === 1; // forward from the left, back from the right

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  BANKS.forEach((cfg, i) => {
    const bank = bankEls[i];
    const x0 = (fromLeft ? -180 : 180) + 'vw';
    const x1 = (fromLeft ? 180 : -180) + 'vw';
    tl.fromTo(bank, { x: x0, opacity: 0 }, { opacity: BANK_ALPHA, duration: 0.55, ease: 'power1.in' }, cfg.delay);
    tl.to(bank, { x: x1, duration: cfg.dur, ease: 'none' }, cfg.delay);
    tl.to(bank, { opacity: 0, duration: 0.5, ease: 'power1.out' }, cfg.delay + cfg.dur - 0.5);
  });

  tl.fromTo(veil, { opacity: 0 }, { opacity: VEIL_ALPHA, duration: 0.65, ease: 'power1.in' }, 0.15);
  tl.to(veil, { opacity: 0, duration: 0.85, ease: 'power1.out' }, 1.2);
  tl.call(() => show(to), null, SWAP_AT);
}

links.forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    sweep(Number(link.dataset.view));
  })
);
