/**
 * Ink wipe editorial plates: an organic bristled diagonal brush clip sweeps across a
 * pinned stage on scroll, pulling a layered dry-brush ink stroke across the frontier to
 * uncover three studio print plates in sequence.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the brush wipe lags behind scroll
const BRISTLE_SAMPLES = 120; // vertices sampled along the organic brush frontier
const BRISTLE_DEPTH = 6.2; // viewport percentage amplitude of the sweeping ink wave
// ---------------------------------------------------------------------------------------------

const plate2 = document.querySelector('[data-plate="1"]');
const plate3 = document.querySelector('[data-plate="2"]');
const brushWash = document.querySelector('[data-brush-wash]');
const brushCore = document.querySelector('[data-brush-core]');
const brushDry1 = document.querySelector('[data-brush-dry1]');
const brushDry2 = document.querySelector('[data-brush-dry2]');
const plateLabel = document.querySelector('[data-plate-label]');
const wipePct = document.querySelector('[data-wipe-pct]');

const LABELS = ['PLATE I · RAW OCHRE', 'PLATE II · NOCTURNE RELIEF', 'PLATE III · VITRIFIED EMBER'];

// Layered low-frequency calligraphic sweep + subtle fine dry-brush bristle grain.
const bristleOffset = (s, seed) =>
  (Math.sin(s * Math.PI * 2.2 + seed) * 0.58 +
    Math.sin(s * Math.PI * 5.6 + seed * 1.9) * 0.24 +
    Math.cos(s * Math.PI * 13.0 + seed * 0.7) * 0.11 +
    Math.sin(s * Math.PI * 29.0 + seed * 2.3) * 0.07) *
  BRISTLE_DEPTH;

// Build both a CSS clip-path polygon (0..100%) and offset SVG dry-brush paths (0..1000).
const buildFrontier = (t, seed) => {
  const clamped = gsap.utils.clamp(0, 1, t);
  if (clamped <= 0.001) return { clip: 'polygon(0% 0%, 0% 0%, 0% 0%)', active: false };
  if (clamped >= 0.999) return { clip: 'polygon(-5% -5%, 105% -5%, 105% 105%, -5% 105%)', active: false };

  const front = -26 + clamped * 252; // diagonal sum x + y in %
  const amp = Math.sin(clamped * Math.PI) * 0.7 + 0.3;
  const polyPts = [];
  const corePts = [];
  const dry1Pts = [];
  const dry2Pts = [];

  for (let i = 0; i <= BRISTLE_SAMPLES; i++) {
    const s = i / BRISTLE_SAMPLES;
    const span = (s - 0.5) * 148;
    const jag = bristleOffset(s, seed) * amp;
    const x = front * 0.5 + span + jag;
    const y = front * 0.5 - span + jag;
    polyPts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
    corePts.push(`${(x * 10).toFixed(1)} ${(y * 10).toFixed(1)}`);
    dry1Pts.push(`${((x + 1.4) * 10).toFixed(1)} ${((y + 1.4) * 10).toFixed(1)}`);
    dry2Pts.push(`${((x + 2.6) * 10).toFixed(1)} ${((y + 2.6) * 10).toFixed(1)}`);
  }

  const clip = `polygon(${polyPts.join(', ')}, 140% -40%, -40% -40%, -40% 140%)`;
  return {
    clip,
    core: `M ${corePts.join(' L ')}`,
    dry1: `M ${dry1Pts.join(' L ')}`,
    dry2: `M ${dry2Pts.join(' L ')}`,
    active: true,
  };
};

const render = (p) => {
  const t1 = gsap.utils.clamp(0, 1, (p - 0.04) / 0.44);
  const t2 = gsap.utils.clamp(0, 1, (p - 0.52) / 0.44);

  const f1 = buildFrontier(t1, 0.6);
  const f2 = buildFrontier(t2, 2.1);

  plate2.style.clipPath = f1.clip;
  plate3.style.clipPath = f2.clip;

  const activeFrontier = f2.active ? f2 : f1.active ? f1 : null;
  if (activeFrontier) {
    brushWash.setAttribute('d', activeFrontier.core);
    brushCore.setAttribute('d', activeFrontier.core);
    brushDry1.setAttribute('d', activeFrontier.dry1);
    brushDry2.setAttribute('d', activeFrontier.dry2);
    brushWash.setAttribute('opacity', '0.24');
    brushCore.setAttribute('opacity', '0.86');
    brushDry1.setAttribute('opacity', '0.58');
    brushDry2.setAttribute('opacity', '0.36');
  } else {
    brushWash.setAttribute('opacity', '0');
    brushCore.setAttribute('opacity', '0');
    brushDry1.setAttribute('opacity', '0');
    brushDry2.setAttribute('opacity', '0');
  }

  const idx = p < 0.26 ? 0 : p < 0.74 ? 1 : 2;
  plateLabel.textContent = LABELS[idx];
  wipePct.textContent = `WIPE ${String(Math.round(p * 100)).padStart(3, '0')}%`;
};

const state = { progress: 0 };
render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
