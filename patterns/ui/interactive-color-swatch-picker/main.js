/**
 * Minimal design-system swatch bar that glides an active focus ring across curated palettes
 * with velocity-scaled stretch while morphing a live preview chip and token readouts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE_DURATION = 1.35; // seconds for the active ring glide and palette morph
const GLIDE_EASE = 'power3.inOut'; // smooth travel curve across swatches
const STRETCH_MAX = 1.28; // horizontal ring stretch at peak glide velocity
const PALETTES = [
  { name: 'Vermilion 600', title: 'Vermilion', code: 'TOKEN 01', hex: '#d94826', soft: '#fdf2ef', oklch: '58% 0.19 34', contrast: '5.4:1 AA', role: 'Primary Action', sub: 'High-energy editorial accent for primary triggers and callouts.' },
  { name: 'Cobalt 600', title: 'Cobalt', code: 'TOKEN 02', hex: '#2563eb', soft: '#eff6ff', oklch: '55% 0.21 262', contrast: '6.1:1 AA', role: 'Interactive Focus', sub: 'Crisp precision blue tuned for product controls and navigation.' },
  { name: 'Ochre 700', title: 'Ochre', code: 'TOKEN 03', hex: '#b45309', soft: '#fffbeb', oklch: '56% 0.15 58', contrast: '5.8:1 AA', role: 'Editorial Highlight', sub: 'Warm mineral amber built for badges, warnings, and craft UI.' },
  { name: 'Botanical 700', title: 'Botanical', code: 'TOKEN 04', hex: '#0f766e', soft: '#f0fdfa', oklch: '51% 0.10 186', contrast: '6.9:1 AAA', role: 'Verified Surface', sub: 'Calm deep teal engineered for high-contrast confirmation states.' },
  { name: 'Ultraviolet 700', title: 'Ultraviolet', code: 'TOKEN 05', hex: '#6d28d9', soft: '#f5f3ff', oklch: '49% 0.23 292', contrast: '7.4:1 AAA', role: 'Creative Accent', sub: 'Saturated violet for AI surfaces, badges, and studio highlights.' },
  { name: 'Graphite 800', title: 'Graphite', code: 'TOKEN 06', hex: '#1e293b', soft: '#f1f5f9', oklch: '28% 0.03 256', contrast: '14.2:1 AAA', role: 'Neutral Ink', sub: 'Architectural slate anchor for monochrome primary controls.' },
];
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-swatch-bar]');
const ring = document.querySelector('[data-active-ring]');
const swatches = [...document.querySelectorAll('[data-swatch]')];
const activeName = document.querySelector('[data-active-name]');
const hexEl = document.querySelector('[data-hex]');
const oklchEl = document.querySelector('[data-oklch]');
const contrastEl = document.querySelector('[data-contrast]');
const chip = document.querySelector('[data-preview-chip]');
const chipRole = document.querySelector('[data-chip-role]');
const chipCode = document.querySelector('[data-chip-code]');
const chipTitle = document.querySelector('[data-chip-title]');
const chipSub = document.querySelector('[data-chip-sub]');
const sampleUi = document.querySelector('[data-sample-ui]');
const samplePill = document.querySelector('[data-sample-pill]');
const sampleBtn = document.querySelector('[data-sample-btn]');

let currentIndex = 0;
let activeTl = null;

function targetRingX(index) {
  const btn = swatches[index];
  const center = btn.offsetLeft + btn.offsetWidth / 2;
  return center - ring.offsetWidth / 2;
}

function applyInstant(index) {
  const p = PALETTES[index];
  currentIndex = index;
  gsap.set(ring, {
    x: targetRingX(index),
    scaleX: 1,
    scaleY: 1,
    borderColor: p.hex,
    boxShadow: `0 0 0 4px ${p.hex}24`,
  });
  gsap.set(chip, { backgroundColor: p.hex });
  gsap.set(sampleUi, { backgroundColor: p.soft });
  gsap.set(samplePill, { color: p.hex });
  gsap.set(sampleBtn, { backgroundColor: p.hex });
  activeName.textContent = p.name;
  hexEl.textContent = p.hex.toUpperCase();
  oklchEl.textContent = p.oklch;
  contrastEl.textContent = p.contrast;
  chipRole.textContent = p.role;
  chipCode.textContent = p.code;
  chipTitle.textContent = p.title;
  chipSub.textContent = p.sub;
}

function selectPalette(index) {
  if (index === currentIndex) return;
  if (activeTl) activeTl.kill();

  const p = PALETTES[index];
  const prevBtn = swatches[currentIndex];
  const nextBtn = swatches[index];
  currentIndex = index;

  const destX = targetRingX(index);
  const half = GLIDE_DURATION * 0.5;

  activeTl = gsap.timeline();
  activeTl
    .to(ring, { x: destX, borderColor: p.hex, boxShadow: `0 0 0 4px ${p.hex}24`, duration: GLIDE_DURATION, ease: GLIDE_EASE }, 0)
    .to(ring, { scaleX: STRETCH_MAX, scaleY: 0.86, duration: half, ease: 'power2.out' }, 0)
    .to(ring, { scaleX: 1, scaleY: 1, duration: half, ease: 'back.out(2)' }, half)
    .to(prevBtn, { scale: 1, duration: 0.35, ease: 'power2.out' }, 0)
    .to(nextBtn, { scale: 1.08, duration: 0.45, ease: 'back.out(2)' }, half * 0.8)
    .to(chip, { backgroundColor: p.hex, duration: GLIDE_DURATION, ease: 'power2.inOut' }, 0)
    .to(sampleUi, { backgroundColor: p.soft, duration: GLIDE_DURATION, ease: 'power2.inOut' }, 0)
    .to(samplePill, { color: p.hex, duration: GLIDE_DURATION, ease: 'power2.inOut' }, 0)
    .to(sampleBtn, { backgroundColor: p.hex, duration: GLIDE_DURATION, ease: 'power2.inOut' }, 0)
    .to([chipTitle, chipSub], { opacity: 0.35, y: 6, duration: half * 0.7, ease: 'power2.in' }, 0.1)
    .call(() => {
      activeName.textContent = p.name;
      hexEl.textContent = p.hex.toUpperCase();
      oklchEl.textContent = p.oklch;
      contrastEl.textContent = p.contrast;
      chipRole.textContent = p.role;
      chipCode.textContent = p.code;
      chipTitle.textContent = p.title;
      chipSub.textContent = p.sub;
    }, null, half * 0.9)
    .to([chipTitle, chipSub], { opacity: 1, y: 0, duration: half, ease: 'power3.out' }, half * 0.95);
}

swatches.forEach((btn, idx) => {
  btn.addEventListener('click', () => selectPalette(idx));
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') selectPalette((currentIndex + 1) % PALETTES.length);
  if (e.key === 'ArrowLeft') selectPalette((currentIndex - 1 + PALETTES.length) % PALETTES.length);
});

window.addEventListener('resize', () => {
  gsap.set(ring, { x: targetRingX(currentIndex) });
});

applyInstant(0);
gsap.set(swatches[0], { scale: 1.08 });
