/**
 * Concentric rings reveal. Each ring is a full-screen layer painted as a band that runs from
 * its own inner radius (--r) out to the inner radius of the ring in front of it (--edge); the
 * cover is the outermost band and reaches past every corner. A scrubbed progress value opens
 * the rings one after another, so the cover peels away in bands and the photograph underneath
 * is uncovered from the middle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the rings lag behind the scroll
const RINGS = ['#0f0f12', '#ff5a1f', '#f4f1ea', '#1b2a63']; // band colours, outer cover first
const LEAD = 0.04; // share of the track spent fading the cover title before the first ring opens
const STAGGER = 0.1; // share of the track between one ring opening and the next; sets band width
const SPREAD = 0.6; // share of the track one ring takes to travel from the centre to the corners
const ZOOM = 1.25; // starting scale of the photograph
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('.cover');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The inner rings are created in front of the photograph and behind the cover.
const rings = [cover];
RINGS.slice(1).forEach((color) => {
  const ring = document.createElement('div');
  ring.className = 'ring';
  ring.dataset.ring = '';
  ring.style.setProperty('--color', color);
  cover.before(ring);
  rings.push(ring);
});

const state = { progress: 0 };
let reach = 1; // radius in px that clears the farthest corner of the viewport
const px = (value) => `${value.toFixed(1)}px`;

function layout() {
  reach = Math.hypot(window.innerWidth / 2, window.innerHeight / 2); // centre to the farthest corner
  const opens = rings.map((_, index) => gsap.utils.clamp(0, 1, (state.progress - LEAD - index * STAGGER) / SPREAD));
  rings.forEach((ring, index) => {
    ring.style.setProperty('--r', px(opens[index] * reach));
    ring.style.setProperty('--edge', px((index ? opens[index - 1] : 1) * reach));
  });
}

const lastRingEnds = LEAD + (rings.length - 1) * STAGGER + SPREAD;

if (reduced) {
  state.progress = 1;
  layout();
  gsap.set('.hero img', { scale: 1 });
  gsap.set('[data-fade]', { autoAlpha: 0 });
  gsap.set('[data-card]', { autoAlpha: 1, y: 0 });
} else {
  // One timeline spans the whole track, so the rings, the zoom and the caption share the same
  // 0-1 progress.
  const timeline = gsap.timeline({
    defaults: { duration: 1, ease: 'none' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  timeline.to('[data-fade]', { autoAlpha: 0, duration: LEAD, ease: 'power1.out' }, 0);
  timeline.to(state, { progress: 1, onUpdate: layout }, 0);
  timeline.fromTo('.hero img', { scale: ZOOM }, { scale: 1, duration: lastRingEnds }, 0);
  timeline.fromTo(
    '[data-card]',
    { autoAlpha: 0, y: 28 },
    { autoAlpha: 1, y: 0, duration: 1 - lastRingEnds, ease: 'power2.out' },
    lastRingEnds,
  );
}

layout();
window.addEventListener('resize', layout);
