/**
 * Nested Panel Scroll Lock.
 *
 * ScrollTrigger pins the split stage and maps vertical window scroll progress directly onto
 * the nested panel's `scrollTop`. The outer page stays locked in place until the panel reaches
 * the bottom of its content, then releases into the closing section.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LOCK_SCROLL_MULTIPLIER = 1.9; // how much window scroll distance drives the panel (× panel scroll range)
const SCRUB = 0.25; // slight smoothing in seconds for the inner scroll sync
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-lock-stage]');
const panel = document.querySelector('[data-panel]');
const fill = document.querySelector('[data-fill]');
const percentEl = document.querySelector('[data-percent]');
const clauseEl = document.querySelector('[data-clause]');
const statusPill = document.querySelector('[data-status]');
const statusText = document.querySelector('[data-status-text]');
const thumb = document.querySelector('[data-thumb]');
const specs = panel.querySelectorAll('.spec');

const maxPanelScroll = () => Math.max(1, panel.scrollHeight - panel.clientHeight);
const railEl = thumb.parentElement;

const state = { progress: 0 };

function applyProgress(p) {
  const clamped = Math.max(0, Math.min(1, p));
  panel.scrollTop = clamped * maxPanelScroll();

  const pct = Math.round(clamped * 100);
  percentEl.textContent = `${pct}%`;
  gsap.set(fill, { scaleX: clamped });

  const clauseIndex = Math.min(specs.length, Math.floor(clamped * specs.length) + 1);
  clauseEl.textContent = `${String(clauseIndex).padStart(2, '0')} / ${String(specs.length).padStart(2, '0')}`;

  const thumbTravel = Math.max(0, railEl.clientHeight - thumb.clientHeight);
  gsap.set(thumb, { y: clamped * thumbTravel });

  statusPill.classList.toggle('is-locked', clamped > 0.01 && clamped < 0.99);
  statusPill.classList.toggle('is-done', clamped >= 0.99);
  if (clamped >= 0.99) {
    statusText.textContent = 'Panel complete · Unlocked';
  } else if (clamped > 0.01) {
    statusText.textContent = `Page locked · Panel ${pct}%`;
  } else {
    statusText.textContent = 'Scroll to engage lock';
  }
}

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: () => `+=${Math.round(maxPanelScroll() * LOCK_SCROLL_MULTIPLIER)}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
  },
  onUpdate: () => applyProgress(state.progress),
});

// Forward wheel events over the panel to the window so scrolling inside the panel drives the lock cleanly.
panel.addEventListener(
  'wheel',
  (event) => {
    event.preventDefault();
    window.scrollBy(0, event.deltaY);
  },
  { passive: false }
);

applyProgress(0);
