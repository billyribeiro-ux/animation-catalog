/**
 * Divider Wave Scroll: multi-layered SVG wave dividers shift phase and modulate amplitude
 * continuously as the page scrolls, creating fluid organic transitions between color bands.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the wave phase lags smoothly behind scroll
const AMPLITUDE = 36; // base wave height in viewBox units
const CYCLES = 1.65; // primary sine cycles across the viewport width
const PHASE_TRAVEL = Math.PI * 3.4; // total phase rotation across the full scroll range
const SAMPLES = 44; // horizontal sample points per SVG path
// ---------------------------------------------------------------------------------------------

const WIDTH = 1440;
const HEIGHT = 170;

function buildWavePath(phase, amplitude, baseline, freqMul, harmonic) {
  let d = `M 0 ${HEIGHT} L 0 `;
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const x = t * WIDTH;
    const angle = t * Math.PI * 2 * CYCLES * freqMul + phase;
    const y =
      baseline +
      Math.sin(angle) * amplitude +
      Math.sin(angle * 2.1 - phase * 0.65) * (amplitude * harmonic);
    d += i === 0 ? `${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  d += ` L ${WIDTH} ${HEIGHT} Z`;
  return d;
}

const waves = gsap.utils.toArray('[data-wave]').map((el) => ({
  basePhase: Number(el.dataset.phase || 0),
  dir: Number(el.dataset.dir || 1),
  back: el.querySelector('[data-layer="back"]'),
  mid: el.querySelector('[data-layer="mid"]'),
  front: el.querySelector('[data-layer="front"]'),
}));

function renderWaves(progress) {
  const swell = 0.78 + 0.34 * Math.sin(progress * Math.PI);
  waves.forEach((w) => {
    const shift = progress * PHASE_TRAVEL * w.dir + w.basePhase;
    w.back.setAttribute('d', buildWavePath(shift * 0.7 + 1.1, AMPLITUDE * 0.95 * swell, 66, 0.9, 0.28));
    w.mid.setAttribute('d', buildWavePath(shift * 1.15 - 0.8, AMPLITUDE * 0.82 * swell, 84, 1.15, 0.22));
    w.front.setAttribute('d', buildWavePath(shift, AMPLITUDE * swell, 98, 1.0, 0.18));
  });
}

// Render initial scroll=0 geometry immediately.
renderWaves(0);

const state = { progress: 0 };

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: document.body,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderWaves(state.progress);
  },
});
