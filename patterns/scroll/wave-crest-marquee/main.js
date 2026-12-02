/**
 * Wave Crest Marquee: five horizontal typography bands translate in alternating marquee
 * directions while every glyph undulates vertically along a live sine crest whose phase and
 * amplitude respond to both scroll position and damped scroll velocity.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_AMP = 14; // resting sine crest amplitude in px at scroll ends
const MID_CREST_AMP = 30; // harmonic scroll-position crest swell peaking at mid-scroll
const VELOCITY_AMP = 26; // extra px crest swell injected by scroll velocity
const WAVE_FREQ = 0.28; // spatial radians per character token across a band
const PHASE_TURNS = 4.2; // total radians of phase advance per half-turn across full scroll
const MARQUEE_SHIFT = 340; // horizontal px travel per band across the scroll range
const SPRING_DECAY = 4.2; // exponential decay rate (1/s) for velocity boost
// ---------------------------------------------------------------------------------------------

const bandEls = [...document.querySelectorAll('[data-band]')];
const refWave1 = document.querySelector('[data-ref-wave-1]');
const refWave2 = document.querySelector('[data-ref-wave-2]');
const statusEl = document.querySelector('[data-status]');
const phaseEl = document.querySelector('[data-phase]');
const ampEl = document.querySelector('[data-amp]');
const boostEl = document.querySelector('[data-boost]');
const pctEl = document.querySelector('[data-pct]');

// Build repeated glyph spans per band so each letter rides the sine crest smoothly
const bands = bandEls.map((el) => {
  const repeated = el.dataset.text.repeat(2);
  const glyphs = [...repeated].map((ch) => {
    const span = document.createElement('span');
    span.className = 'band-glyph';
    span.textContent = ch === ' ' ? '\u00A0' : ch;
    el.appendChild(span);
    return span;
  });
  return {
    el,
    glyphs,
    dir: Number(el.dataset.dir),
    offset: Number(el.dataset.offset),
  };
});

let lastY = window.scrollY;
let velBoost = 0;
let lastNow = performance.now();

function getScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
}

window.addEventListener(
  'scroll',
  () => {
    const y = window.scrollY;
    const delta = Math.abs(y - lastY);
    lastY = y;
    if (delta > 0) {
      velBoost = Math.min(1, velBoost * 0.5 + delta * 0.008);
    }
  },
  { passive: true },
);

function buildWavePath(phase, amp, yCenter) {
  const points = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = t * 1280;
    const y = yCenter + Math.sin(t * Math.PI * 3.2 + phase) * amp;
    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return points.join(' ');
}

function renderFrame(progress) {
  const phase = progress * Math.PI * PHASE_TURNS;
  const posAmp = BASE_AMP + Math.sin(progress * Math.PI) * MID_CREST_AMP;
  const boostPx = velBoost * VELOCITY_AMP;
  const totalAmp = posAmp + boostPx;

  for (let b = 0; b < bands.length; b++) {
    const band = bands[b];
    const baseShift = band.dir < 0 ? -progress * MARQUEE_SHIFT : (progress - 1) * MARQUEE_SHIFT;
    band.el.style.transform = `translate3d(${baseShift.toFixed(1)}px, 0, 0)`;

    const glyphs = band.glyphs;
    const bandPhase = phase * band.dir + band.offset;
    for (let i = 0; i < glyphs.length; i++) {
      const arg = i * WAVE_FREQ + bandPhase;
      const y = Math.sin(arg) * totalAmp;
      const rot = Math.cos(arg) * (totalAmp * 0.14);
      glyphs[i].style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
    }
  }

  refWave1.setAttribute('d', buildWavePath(phase, totalAmp * 1.65, 360));
  refWave2.setAttribute('d', buildWavePath(-phase * 0.85 + 1.4, totalAmp * 1.25, 360));

  statusEl.textContent = `CREST AMPLITUDE ${Math.round(totalAmp)} PX`;
  phaseEl.textContent = `${(phase / Math.PI).toFixed(2)} π`;
  ampEl.textContent = `${Math.round(totalAmp)} PX`;
  boostEl.textContent = `+${String(Math.round(boostPx)).padStart(2, '0')} PX`;
  pctEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
}

// Render initial crest synchronously
renderFrame(getScrollProgress());

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  velBoost *= Math.exp(-SPRING_DECAY * dt);
  if (velBoost < 0.002) velBoost = 0;

  renderFrame(getScrollProgress());
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
