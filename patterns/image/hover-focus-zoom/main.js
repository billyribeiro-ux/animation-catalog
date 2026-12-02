/**
 * Hover focus zoom: magnifies an image directly into an authored off-center focal point while
 * clamping edge bounds so no empty space appears and tracking the focal landmark with a live
 * optical viewfinder reticle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM_SCALE = 2.35; // magnification factor at full hover
const FOCAL_X = 0.68; // initial horizontal focal coordinate (0..1)
const FOCAL_Y = 0.34; // initial vertical focal coordinate (0..1)
const CENTER_PULL = 0.72; // how strongly the focal point glides toward frame center
const DURATION = 1.25; // seconds for the focal zoom transition
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-focus-card]');
const img = document.querySelector('[data-img]');
const vignette = document.querySelector('[data-vignette]');
const reticle = document.querySelector('[data-reticle]');
const ring = document.querySelector('[data-ring]');
const zoomReadout = document.querySelector('[data-zoom-readout]');
const originReadout = document.querySelector('[data-origin-readout]');
const hudName = document.querySelector('[data-hud-name]');
const hudState = document.querySelector('[data-hud-state]');
const presets = [...document.querySelectorAll('[data-preset]')];

const state = { t: 0, fx: FOCAL_X, fy: FOCAL_Y, name: 'Upper Crest' };
let width = 1;
let height = 1;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function render() {
  const t = state.t;
  const s = 1 + (ZOOM_SCALE - 1) * t;
  const gx = state.fx + (0.5 - state.fx) * (t * CENTER_PULL);
  const gy = state.fy + (0.5 - state.fy) * (t * CENTER_PULL);

  const tx = clamp(gx * width - state.fx * width * s, width * (1 - s), 0);
  const ty = clamp(gy * height - state.fy * height * s, height * (1 - s), 0);

  img.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(4)})`;

  const rx = state.fx * width * s + tx;
  const ry = state.fy * height * s + ty;
  const ringScale = 1 + t * 0.55;
  reticle.style.transform = `translate3d(${rx.toFixed(2)}px, ${ry.toFixed(2)}px, 0)`;
  ring.style.transform = `scale(${ringScale.toFixed(3)}) rotate(${(t * 45).toFixed(1)}deg)`;
  vignette.style.opacity = (t * 0.9).toFixed(3);

  const label = `${s.toFixed(2)}×`;
  zoomReadout.textContent = label;
  originReadout.textContent = `${Math.round(state.fx * 100)}% · ${Math.round(state.fy * 100)}%`;
  hudName.textContent = `TARGET · ${state.name.toUpperCase()}`;
  hudState.textContent = `${t < 0.2 ? 'WIDE' : t < 0.8 ? 'FOCUSING' : 'LOCKED'} · ${label}`;
}

function resize() {
  const rect = card.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  render();
}

new ResizeObserver(resize).observe(card);
resize();

card.addEventListener('pointerenter', () => {
  gsap.to(state, { t: 1, duration: DURATION, ease: EASE, overwrite: true, onUpdate: render });
});

card.addEventListener('pointerleave', () => {
  gsap.to(state, { t: 0, duration: DURATION * 0.78, ease: 'power3.out', overwrite: true, onUpdate: render });
});

presets.forEach((btn) => {
  btn.addEventListener('click', () => {
    const [x, y, name] = btn.dataset.preset.split(',');
    presets.forEach((b) => b.classList.toggle('active', b === btn));
    state.name = name;
    gsap.to(state, {
      fx: Number(x),
      fy: Number(y),
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: render,
    });
  });
});
