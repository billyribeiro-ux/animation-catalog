/**
 * Perspective Tilt Shelf Row.
 *
 * Three framed prints resting along a daylight gallery shelf pivot straight toward the viewer
 * one-by-one as the visitor scrolls, while the neighbouring prints settle calmly at opposing
 * gallery angles with softened depth and specular glass glaze.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // scroll smoothing lag in seconds
const REST_ANGLE = 34; // resting Y-axis tilt in degrees for non-focused prints
const FOCUS_LIFT_Z = 48; // forward Z push in px when a print faces straight ahead
const REST_DEPTH_Z = -24; // recessed Z depth in px for angled prints
const CAPTIONS = [
  'Plate I — Chromatic Dusk, pigment print pivoted square to the viewer.',
  'Plate II — Ochre Ridge, archival study centered along the gallery shelf.',
  'Plate III — Tessellated Light, final edition turned cleanly forward.',
];
// ---------------------------------------------------------------------------------------------

const slots = [...document.querySelectorAll('[data-slot]')];
const frames = slots.map((slot) => slot.querySelector('[data-frame]'));
const glazes = slots.map((slot) => slot.querySelector('[data-glaze]'));
const roomEl = document.querySelector('[data-room]');
const captionEl = document.querySelector('[data-caption]');
const indicatorsEl = document.querySelector('[data-indicators]');

const state = { focus: 0 };

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function applyFocus(focus) {
  const activeIdx = Math.round(clamp(focus, 0, slots.length - 1));

  slots.forEach((slot, i) => {
    const delta = i - focus; // 0 when centered; negative left of focus, positive right
    const absD = Math.min(1, Math.abs(delta));
    // Smooth dwell curve so each print locks gently square at 0, 1, 2.
    const smoothD = absD * absD * (3 - 2 * absD);
    const angle = -Math.sign(delta) * REST_ANGLE * smoothD;
    const z = FOCUS_LIFT_Z + (REST_DEPTH_Z - FOCUS_LIFT_Z) * smoothD;
    const scale = 1.05 - 0.09 * smoothD;
    const y = -8 * (1 - smoothD);

    gsap.set(frames[i], {
      rotateY: angle,
      z,
      y,
      scale,
    });
    gsap.set(glazes[i], { opacity: 0.14 + smoothD * 0.58 });
    slot.dataset.active = i === activeIdx ? 'true' : 'false';
  });

  roomEl.textContent = `FOCUSED PRINT · 0${activeIdx + 1} OF 03`;
  captionEl.textContent = CAPTIONS[activeIdx];
  const numerals = ['I', 'II', 'III'].map((n, idx) => (idx === activeIdx ? `<b>${n}</b>` : n));
  indicatorsEl.innerHTML = `<span>${numerals.join(' · ')}</span>`;
}

// Explicit starting state before building the scrubbed timeline.
applyFocus(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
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
    focus: slots.length - 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => applyFocus(state.focus),
  },
  0
);
