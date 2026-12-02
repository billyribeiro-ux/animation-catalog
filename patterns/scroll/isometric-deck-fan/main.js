/**
 * Scroll-driven isometric deck fan.
 *
 * Six project cards begin tightly stacked in isometric projection and fan out along a diagonal
 * axis as scroll progresses from 0 to 1. A travelling Gaussian lift highlights one card at a
 * time along the sweep so the deck feels tactile rather than rigidly linear.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the deck lags behind the scroll
const STACK_STEP = 16; // px spacing between adjacent cards when stacked at scroll 0
const FAN_STEP = 114; // px spacing between adjacent cards when fully fanned at scroll 1
const TRACK_ANGLE_DEG = -25; // diagonal track angle in screen space
const ISO_TILT_X = 50; // isometric X rotation in degrees
const ISO_ROT_Z = -34; // base isometric Z rotation in degrees
const FAN_SPLAY_DEG = 2.4; // subtle angular splay per card at full spread
const LIFT_PX = 42; // upward elevation of the focused card along the sweep
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const idxEl = document.querySelector('[data-active-idx]');
const titleEl = document.querySelector('[data-active-title]');
const scopeEl = document.querySelector('[data-active-scope]');
const spreadEl = document.querySelector('[data-spread]');

const count = cards.length;
const mid = (count - 1) / 2;
const rad = (TRACK_ANGLE_DEG * Math.PI) / 180;
const dirX = Math.cos(rad);
const dirY = Math.sin(rad);
const state = { progress: 0 };

const smoothstep = (t) => t * t * (3 - 2 * t);

function render() {
  const p = Math.max(0, Math.min(1, state.progress));
  const spread = smoothstep(p);
  const scale = Math.min(1, Math.max(0.68, window.innerWidth / 1280));
  const step = (STACK_STEP + (FAN_STEP - STACK_STEP) * spread) * scale;
  const cursor = p * (count - 1);
  const activeIdx = Math.round(cursor);

  cards.forEach((card, index) => {
    // Card 01 begins on the top-right face of the stack so the deck peels cleanly down-left.
    const offset = mid - index;
    const dist = offset * step;
    const focusBell = Math.exp(-(((index - cursor) / 0.72) ** 2));
    const lift = focusBell * LIFT_PX * (0.2 + 0.8 * spread);

    const x = dirX * dist;
    const y = dirY * dist - lift;
    const z = (count - 1 - index) * 10 + focusBell * 28;
    const rotX = ISO_TILT_X - lift * 0.22;
    const rotZ = ISO_ROT_Z + offset * FAN_SPLAY_DEG * spread;

    card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;
    card.classList.toggle('is-focus', index === activeIdx);
  });

  const activeCard = cards[activeIdx];
  idxEl.textContent = `${String(activeIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  titleEl.textContent = activeCard.dataset.title;
  scopeEl.textContent = activeCard.dataset.scope;
  spreadEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

render();

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: render,
  },
  0,
);

window.addEventListener('resize', render);
