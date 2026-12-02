/**
 * Logo cycling through brand colors. A multi-facet SVG emblem, wordmark accent and ambient
 * backdrop glow interpolate continuously across four curated brand colorways. Each stop also
 * updates the active swatch chip and token readout, and clicking a chip jumps straight to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PALETTES = [
  { name: 'SOLAR', primary: '#ff5a1f', secondary: '#ffb74d', accent: '#ffd580', aura: 'rgba(255, 90, 31, 0.28)' },
  { name: 'COBALT', primary: '#3b82f6', secondary: '#38bdf8', accent: '#a5f3fc', aura: 'rgba(59, 130, 246, 0.28)' },
  { name: 'EMERALD', primary: '#10b981', secondary: '#84cc16', accent: '#d9f99d', aura: 'rgba(16, 185, 129, 0.28)' },
  { name: 'ORCHID', primary: '#d946ef', secondary: '#f43f5e', accent: '#fda4af', aura: 'rgba(217, 70, 239, 0.28)' },
];
const TRANSITION = 0.85; // seconds each color morph takes
const HOLD = 0.35; // seconds each brand palette holds before shifting
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const primaryEls = gsap.utils.toArray('[data-primary]');
const secondaryEls = gsap.utils.toArray('[data-secondary]');
const accentEls = gsap.utils.toArray('[data-accent]');
const wordAccent = document.querySelector('[data-word-accent]');
const aura = document.querySelector('[data-aura]');
const token = document.querySelector('[data-token]');
const swatches = [...document.querySelectorAll('[data-swatch]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function markActive(index) {
  const p = PALETTES[index];
  swatches.forEach((chip, i) => chip.classList.toggle('active', i === index));
  token.textContent = `${p.name} / ${p.primary.toUpperCase()}`;
}

function applyImmediate(index) {
  const p = PALETTES[index];
  gsap.set(primaryEls, { fill: p.primary });
  gsap.set(secondaryEls, { fill: p.secondary });
  gsap.set(accentEls, { fill: p.accent });
  gsap.set(wordAccent, { color: p.primary });
  gsap.set(aura, { '--aura': p.aura });
  markActive(index);
}

applyImmediate(0);

if (!reduced) {
  const step = HOLD + TRANSITION;
  const cycle = gsap.timeline({ repeat: -1 });

  PALETTES.forEach((_, index) => {
    const next = (index + 1) % PALETTES.length;
    const p = PALETTES[next];
    const at = index * step + HOLD;

    cycle
      .call(markActive, [next], at + TRANSITION * 0.35)
      .to(primaryEls, { fill: p.primary, duration: TRANSITION, ease: EASE }, at)
      .to(secondaryEls, { fill: p.secondary, duration: TRANSITION, ease: EASE }, at)
      .to(accentEls, { fill: p.accent, duration: TRANSITION, ease: EASE }, at)
      .to(wordAccent, { color: p.primary, duration: TRANSITION, ease: EASE }, at)
      .to(aura, { '--aura': p.aura, duration: TRANSITION, ease: EASE }, at);
  });

  // Subtle emblem rotation breath paired with the palette shift.
  gsap.to('.emblem', { rotation: 6, duration: step * 2, yoyo: true, repeat: -1, ease: 'sine.inOut' });

  swatches.forEach((chip, index) => {
    chip.addEventListener('click', () => {
      cycle.seek(index * step);
      markActive(index);
    });
  });
}
