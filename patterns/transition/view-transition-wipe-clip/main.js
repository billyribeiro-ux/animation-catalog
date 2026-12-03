/**
 * View-transition clip-path wipe.
 *
 * Uses pure CSS @keyframes on ::view-transition-new(root) to sweep a convex polygon or inset
 * clip-path blade across the viewport while ::view-transition-old(root) gently recedes underneath.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2200; // milliseconds for the clip-path blade to cross the viewport
const EASING = 'cubic-bezier(0.55, 0.05, 0.45, 0.95)'; // steady mid-sweep velocity
const DEFAULT_MODE = 'diagonal'; // 'diagonal' | 'horizontal' | 'vertical'
// ---------------------------------------------------------------------------------------------

const SCENES = {
  pavilion: {
    code: 'Pavilion 01 · Concrete Wing',
    heading: 'Concrete<br />Pavilion',
    summary:
      'Cast architectural stone lit by a north clerestory grid. Trigger the transition to sweep an angled clip-path blade across the root view-transition pseudo-elements.',
    ctaLabel: 'Wipe to Obsidian Atrium',
    stamp: 'FIG 01 · 47.37°N 8.54°E · ZURICH',
    spec: 'Surface: Cast Limestone · Daylight 5600K',
  },
  atrium: {
    code: 'Pavilion 02 · Obsidian Atrium',
    heading: 'Obsidian<br />Atrium',
    summary:
      'Blackened basalt walls refract narrow sodium bands across a double-height hall. Switch back to sweep the daylight pavilion across the dark elevation.',
    ctaLabel: 'Wipe to Concrete Pavilion',
    stamp: 'FIG 02 · 59.33°N 18.06°E · STOCKHOLM',
    spec: 'Surface: Honed Basalt · Tungsten 3200K',
  },
};

const root = document.documentElement;
root.style.setProperty('--wipe-duration', `${DURATION}ms`);
root.style.setProperty('--wipe-ease', EASING);
root.dataset.wipe = DEFAULT_MODE;

const trigger = document.querySelector('[data-wipe-trigger]');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const codeEl = document.querySelector('[data-code]');
const headingEl = document.querySelector('[data-heading]');
const summaryEl = document.querySelector('[data-summary]');
const ctaLabelEl = document.querySelector('[data-cta-label]');
const stampEl = document.querySelector('[data-stamp]');
const specEl = document.querySelector('[data-spec]');
const images = [...document.querySelectorAll('[data-img]')];

let current = 'pavilion';
let busy = false;

function renderScene(name) {
  const data = SCENES[name];
  root.dataset.scene = name;
  codeEl.textContent = data.code;
  headingEl.innerHTML = data.heading;
  summaryEl.textContent = data.summary;
  ctaLabelEl.textContent = data.ctaLabel;
  stampEl.textContent = data.stamp;
  specEl.textContent = data.spec;
  images.forEach((img) => img.classList.toggle('is-active', img.dataset.img === name));
  current = name;
}

function runWipe() {
  if (busy) return;
  const next = current === 'pavilion' ? 'atrium' : 'pavilion';

  if (!document.startViewTransition) {
    renderScene(next);
    return;
  }

  busy = true;
  const vt = document.startViewTransition(() => {
    renderScene(next);
  });
  vt.finished.finally(() => {
    busy = false;
  });
}

modeButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    root.dataset.wipe = btn.dataset.mode;
    modeButtons.forEach((item) => item.classList.toggle('is-selected', item === btn));
  });
});

trigger.addEventListener('click', runWipe);
