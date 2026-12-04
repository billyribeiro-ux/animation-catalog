/**
 * Blocks stagger exit preloader.
 *
 * Five full-height columns hold a counting HUD while the load runs. At 100 the HUD lifts
 * away and each column slides upward out of the viewport in a left-to-right stagger,
 * unveiling the page underneath. After a hold the columns descend again in reverse order,
 * the counter resets beneath them, and the cycle repeats.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT_SECONDS = 1.1;  // counter 000 -> 100
const EXIT_STAGGER = 0.12;  // seconds between columns starting their exit
const EXIT_SECONDS = 1.0;   // seconds for one column to clear the viewport
const HOLD_SECONDS = 2.6;   // seconds the page rests fully revealed
const REENTER_SECONDS = 0.85; // seconds for one column to descend back in
const STATUS_LINES = ['Indexing plates', 'Weighing type', 'Cutting stencils', 'Ready'];
// ---------------------------------------------------------------------------------------------

const blocks = gsap.utils.toArray('[data-block]');
const hud = document.querySelector('[data-hud]');
const counter = document.querySelector('[data-count]');
const rule = document.querySelector('[data-rule]');
const status = document.querySelector('[data-status]');
const heroImg = document.querySelector('[data-hero-img]');

const state = { p: 0 };
const tick = () => {
  counter.textContent = String(Math.min(100, Math.round(state.p * 100))).padStart(3, '0');
  gsap.set(rule, { scaleX: state.p });
  const line = STATUS_LINES[Math.min(STATUS_LINES.length - 1, Math.floor(state.p * STATUS_LINES.length))];
  status.textContent = line;
};
tick();

const COUNT_AT = 0.05;
const EXIT_AT = COUNT_AT + COUNT_SECONDS + 0.3;
const EXIT_TAIL = EXIT_STAGGER * (blocks.length - 1) + EXIT_SECONDS;
const BACK_AT = EXIT_AT + EXIT_TAIL + HOLD_SECONDS;
const RE_STAGGER = EXIT_STAGGER * 0.85;
const LANDED_AT = BACK_AT + REENTER_SECONDS + RE_STAGGER * (blocks.length - 1);

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.3 });
tl.to(state, { p: 1, duration: COUNT_SECONDS, ease: 'power1.inOut', onUpdate: tick }, COUNT_AT);
tl.to(hud, { autoAlpha: 0, y: -28, duration: 0.3, ease: 'power2.in' }, EXIT_AT - 0.25);
tl.to(blocks, { yPercent: -101, duration: EXIT_SECONDS, ease: 'power4.inOut', stagger: EXIT_STAGGER }, EXIT_AT);
tl.to(
  blocks,
  { yPercent: 0, duration: REENTER_SECONDS, ease: 'power3.inOut', stagger: { each: RE_STAGGER, from: 'end' } },
  BACK_AT
);
tl.call(
  () => {
    state.p = 0;
    tick();
    gsap.set(hud, { autoAlpha: 1, y: 0 });
  },
  null,
  LANDED_AT + 0.05
);

// Ambient life on the revealed page: the photograph drifts while the marquee runs in CSS.
gsap.to(heroImg, { scale: 1.06, xPercent: -1.5, duration: 4.4, yoyo: true, repeat: -1, ease: 'sine.inOut' });
