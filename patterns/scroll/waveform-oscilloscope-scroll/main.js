/**
 * Waveform oscilloscope scroll. A glowing multi-layered SVG vector trace synthesizes a
 * fundamental sine wave plus higher odd and even harmonics directly from scroll progress.
 * As the page scrolls, frequency rises smoothly and upper overtones blend in, shifting
 * the phosphor beam from a calm pure sine to a complex modulated harmonic spectrum.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the oscilloscope trace lags behind the scroll
const SAMPLES = 220; // horizontal vertex samples along the SVG trace
const BASE_CYCLES = 1.5; // sine cycles visible across the screen at scroll 0
const END_CYCLES = 4.6; // fundamental cycles visible at scroll 1
const AMPLITUDE = 122; // vertical peak excursion in SVG units
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const W = 1120;
const H = 420;
const MID = H / 2;

const track = document.querySelector('[data-track]');
const graticule = document.querySelector('[data-graticule]');
const waveHalo = document.querySelector('[data-wave-halo]');
const waveGlow = document.querySelector('[data-wave-glow]');
const waveCore = document.querySelector('[data-wave-core]');
const waveGhost = document.querySelector('[data-wave-ghost]');
const freqEl = document.querySelector('[data-freq]');
const harmEl = document.querySelector('[data-harm]');
const modEl = document.querySelector('[data-mod]');
const bars = [...document.querySelectorAll('[data-bar]')];

// Build calibrated 10x6 oscilloscope graticule once.
for (let c = 1; c < 10; c++) {
  const x = (W / 10) * c;
  const l = document.createElementNS(SVG_NS, 'line');
  l.setAttribute('x1', x);
  l.setAttribute('y1', 0);
  l.setAttribute('x2', x);
  l.setAttribute('y2', H);
  if (c === 5) l.setAttribute('class', 'axis');
  graticule.appendChild(l);
}
for (let r = 1; r < 6; r++) {
  const y = (H / 6) * r;
  const l = document.createElementNS(SVG_NS, 'line');
  l.setAttribute('x1', 0);
  l.setAttribute('y1', y);
  l.setAttribute('x2', W);
  l.setAttribute('y2', y);
  if (r === 3) l.setAttribute('class', 'axis');
  graticule.appendChild(l);
}

const state = { p: 0 };

function render() {
  const p = state.p;
  const cycles = BASE_CYCLES + (END_CYCLES - BASE_CYCLES) * p;
  const phase = p * Math.PI * 3.5;

  // Harmonic weights progressively enter across the scroll range.
  const w1 = 1.0;
  const w2 = gsap.utils.clamp(0, 1, p * 1.8) * 0.44;
  const w3 = gsap.utils.clamp(0, 1, (p - 0.18) * 1.7) * 0.34;
  const w4 = gsap.utils.clamp(0, 1, (p - 0.42) * 1.9) * 0.24;
  const w5 = gsap.utils.clamp(0, 1, (p - 0.62) * 2.4) * 0.18;
  const norm = w1 + w2 + w3 + w4 + w5;

  let mainD = '';
  let ghostD = '';

  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    const x = u * W;
    // Gentle Hann-like edge taper keeps endpoints anchored cleanly to centre axis.
    const env = Math.sin(u * Math.PI);
    const theta = u * cycles * Math.PI * 2;
    const sample =
      w1 * Math.sin(theta + phase) +
      w2 * Math.sin(theta * 2 - phase * 0.7) +
      w3 * Math.sin(theta * 3 + phase * 1.1) +
      w4 * Math.sin(theta * 4 - phase * 1.4) +
      w5 * Math.sin(theta * 5 + phase * 1.8);
    const y = MID - (sample / norm) * AMPLITUDE * (0.28 + 0.72 * env);

    const overtone =
      w2 * Math.cos(theta * 2 + phase * 0.5) +
      w3 * Math.sin(theta * 3 - phase * 0.9) +
      w5 * Math.sin(theta * 5 + phase * 1.2);
    const gy = MID - overtone * AMPLITUDE * 0.95 * env;

    const cmd = i === 0 ? 'M' : 'L';
    mainD += `${cmd}${x.toFixed(1)} ${y.toFixed(1)} `;
    ghostD += `${cmd}${x.toFixed(1)} ${gy.toFixed(1)} `;
  }

  waveHalo.setAttribute('d', mainD);
  waveGlow.setAttribute('d', mainD);
  waveCore.setAttribute('d', mainD);
  waveGhost.setAttribute('d', ghostD);

  const hz = Math.round(110 + 550 * p);
  const activeHarmonics = (1 + p * 4).toFixed(1);
  freqEl.textContent = `${hz} Hz`;
  harmEl.textContent = `${activeHarmonics}×`;
  modEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;

  const weights = [w1, w2 * 2, w3 * 2.4, w4 * 3.2, w5 * 4];
  bars.forEach((bar, i) => {
    bar.style.height = `${Math.max(4, Math.round(weights[i] * 26))}px`;
  });
}

render();

const timeline = gsap.timeline({
  onUpdate: render,
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
