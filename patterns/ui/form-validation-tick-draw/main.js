/**
 * Form validation tick draw.
 *
 * Each valid field scales and fills its circular status badge while GSAP DrawSVGPlugin strokes
 * the checkmark path from 0% to 100%. Clicking the primary button validates all fields in a
 * staggered cadence; editing any input also updates its individual tick live.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const TICK_DURATION = 0.48; // seconds for the SVG checkmark stroke to draw
const FIELD_STAGGER = 0.36; // seconds between sequential field validations
const BADGE_EASE = 'back.out(2.1)'; // pop curve for the circular badge
const TICK_EASE = 'power2.out'; // stroke draw curve
// ---------------------------------------------------------------------------------------------

const fields = [...document.querySelectorAll('[data-field]')];
const trigger = document.querySelector('[data-validate-trigger]');
const counter = document.querySelector('[data-counter]');
const bar = document.querySelector('[data-bar]');

const rules = [
  (v) => v.trim().length >= 3,
  (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  (v) => /^[a-z0-9-]{4,}$/.test(v.trim()),
  (v) => v.length >= 10,
];

const state = fields.map((el) => ({
  el,
  input: el.querySelector('input'),
  badge: el.querySelector('[data-badge]'),
  tick: el.querySelector('[data-tick]'),
  hint: el.querySelector('[data-hint]'),
  defaultHint: el.querySelector('[data-hint]').textContent,
  validMsg: el.dataset.validMsg,
  valid: false,
}));

// Initialize every checkmark undrawn via DrawSVGPlugin (no CSS stroke-dasharray conflict).
state.forEach(({ tick }) => gsap.set(tick, { drawSVG: '0%' }));

function updateProgress() {
  const count = state.filter((s) => s.valid).length;
  const ratio = count / state.length;
  counter.textContent = `${count} / ${state.length} verified`;
  gsap.to(bar, { scaleX: ratio, duration: 0.38, ease: 'power2.out', overwrite: true });
  trigger.classList.toggle('is-complete', count === state.length);
  trigger.textContent = count === state.length ? 'Workspace Ready — Replay' : 'Verify & Continue';
}

function setFieldValid(item, isValid, instant = false) {
  if (item.valid === isValid && !instant) return;
  item.valid = isValid;
  item.el.classList.toggle('is-valid', isValid);
  item.hint.textContent = isValid ? item.validMsg : item.defaultHint;
  gsap.killTweensOf([item.badge, item.tick]);

  if (isValid) {
    const tl = gsap.timeline();
    tl.to(item.badge, {
      scale: 1.12,
      backgroundColor: '#13734e',
      borderColor: '#13734e',
      duration: 0.22,
      ease: BADGE_EASE,
    })
      .to(item.badge, { scale: 1, duration: 0.2, ease: 'power2.out' }, 0.22)
      .fromTo(item.tick, { drawSVG: '0%' }, { drawSVG: '100%', duration: TICK_DURATION, ease: TICK_EASE }, 0.08);
  } else {
    gsap.to(item.tick, { drawSVG: '0%', duration: instant ? 0 : 0.22, ease: 'power2.in' });
    gsap.to(item.badge, {
      scale: 1,
      backgroundColor: '#efebe2',
      borderColor: '#d9d2c5',
      duration: instant ? 0 : 0.25,
      ease: 'power2.out',
    });
  }
  updateProgress();
}

let sequence = null;

function runSequence() {
  if (sequence) sequence.kill();
  const allValid = state.every((s) => s.valid);
  if (allValid) {
    state.forEach((s) => setFieldValid(s, false, true));
  }

  sequence = gsap.timeline();
  state.forEach((item, index) => {
    const ok = rules[index](item.input.value);
    sequence.call(() => setFieldValid(item, ok), [], index * FIELD_STAGGER);
  });
}

trigger.addEventListener('click', runSequence);

state.forEach((item, index) => {
  item.input.addEventListener('input', () => {
    setFieldValid(item, rules[index](item.input.value));
  });
});
