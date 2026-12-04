/**
 * Iris ring bloom preloader.
 *
 * A thin ring draws its full stroke while a counter and status line run. At 100 the ring
 * pulses once, then scales past the viewport while the live page opens inside it through a
 * circular clip-path iris. After a short hold the dark plate fades back in, everything
 * resets beneath it, and the whole load choreography loops.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_SECONDS = 1.15;  // ring stroke + counter 000 -> 100
const BLOOM_SECONDS = 1.05; // circular iris opening into the page
const HOLD_SECONDS = 2.4;   // seconds the revealed page rests before the plate returns
const RESET_SECONDS = 0.55; // dark plate fade that hides the loop reset
const RING_RADIUS = 104;    // svg circle radius; the dash math derives from it
const STATUS_LINES = ['Warming the press', 'Inking plates', 'Curing emulsion', 'Ready'];
// ---------------------------------------------------------------------------------------------

const arc = document.querySelector('[data-arc]');
const counter = document.querySelector('[data-count]');
const status = document.querySelector('[data-status]');
const chrome = document.querySelector('[data-chrome]');
const backdrop = document.querySelector('[data-backdrop]');
const page = document.querySelector('[data-page]');
const heroImg = document.querySelector('[data-hero-img]');

const CIRC = 2 * Math.PI * RING_RADIUS;
gsap.set(arc, { attr: { 'stroke-dasharray': CIRC, 'stroke-dashoffset': CIRC } });
gsap.set(page, { clipPath: 'circle(0% at 50% 50%)' });

const state = { p: 0 };
const tick = () => {
  counter.textContent = String(Math.min(100, Math.round(state.p * 100))).padStart(3, '0');
  arc.style.strokeDashoffset = String(CIRC * (1 - state.p));
  const line = STATUS_LINES[Math.min(STATUS_LINES.length - 1, Math.floor(state.p * STATUS_LINES.length))];
  status.textContent = line;
};
tick();

const DRAW_AT = 0.08;
const BLOOM_AT = DRAW_AT + DRAW_SECONDS + 0.18;
const HOLD_AT = BLOOM_AT + BLOOM_SECONDS + 0.35;
const LOOP_END = HOLD_AT + HOLD_SECONDS + RESET_SECONDS + 0.05;

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });
tl.to(state, { p: 1, duration: DRAW_SECONDS, ease: 'power1.inOut', onUpdate: tick }, DRAW_AT);
tl.to(arc, { attr: { 'stroke-width': 7 }, duration: 0.16, yoyo: true, repeat: 1, ease: 'sine.inOut' }, BLOOM_AT - 0.3);
tl.fromTo(
  page,
  { clipPath: 'circle(0% at 50% 50%)' },
  { clipPath: 'circle(122% at 50% 50%)', duration: BLOOM_SECONDS, ease: 'power3.inOut', immediateRender: false },
  BLOOM_AT
);
tl.to(chrome, { autoAlpha: 0, scale: 6, duration: 0.9, ease: 'expo.out', transformOrigin: '50% 50%' }, BLOOM_AT + 0.02);
tl.to(backdrop, { autoAlpha: 0, duration: 0.35, ease: 'power1.out' }, BLOOM_AT + 0.42);
tl.to(backdrop, { autoAlpha: 1, duration: RESET_SECONDS, ease: 'power2.in' }, LOOP_END - RESET_SECONDS);
tl.call(
  () => {
    state.p = 0;
    tick();
    gsap.set(chrome, { autoAlpha: 1, scale: 1 });
    gsap.set(page, { clipPath: 'circle(0% at 50% 50%)' });
  },
  null,
  LOOP_END
);

// The revealed page keeps a slow breath on the photograph so the hold is alive.
gsap.to(heroImg, { scale: 1.07, duration: 4.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
