/**
 * Liquid wave curtain transition.
 *
 * Drives a dual-layer SVG sine-wave path upward from the bottom edge to wash across the
 * viewport, swaps the scene beneath the crest, and lifts the trailing wave off the top edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.25; // total seconds for rise, swap and exit wash
const WAVE_AMPLITUDE = 78; // peak sine crest height in SVG units (720 tall)
const WAVE_CYCLES = 2.2; // wave cycles across the viewport width
const SAMPLES = 32; // horizontal path points per wave edge
const PHASE_SPEED = 6.2; // radians of wave drift across the full transition
// ---------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;

const scenes = [...document.querySelectorAll('[data-scene]')];
const svg = document.querySelector('[data-wave-svg]');
const backPath = document.querySelector('[data-wave-back]');
const frontPath = document.querySelector('[data-wave-front]');
const crestPath = document.querySelector('[data-wave-crest]');
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const stationEl = document.querySelector('[data-station]');

let active = 0;
let busy = false;

function sampleEdge(baseY, amp, phase, freq) {
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const x = t * W;
    const primary = Math.sin(t * Math.PI * 2 * freq + phase);
    const harmonic = 0.34 * Math.sin(t * Math.PI * 2 * (freq * 1.7) - phase * 1.3);
    const y = baseY + (primary + harmonic) * amp;
    pts.push([x, y]);
  }
  return pts;
}

function bandPath(topPts, botPts) {
  let d = `M ${topPts[0][0].toFixed(1)} ${topPts[0][1].toFixed(1)}`;
  for (let i = 1; i < topPts.length; i++) {
    d += ` L ${topPts[i][0].toFixed(1)} ${topPts[i][1].toFixed(1)}`;
  }
  for (let i = botPts.length - 1; i >= 0; i--) {
    d += ` L ${botPts[i][0].toFixed(1)} ${botPts[i][1].toFixed(1)}`;
  }
  return `${d} Z`;
}

function linePath(pts) {
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  }
  return d;
}

function drawWave(progress) {
  // Phase 1 (0..0.52): top crest rises from bottom to top.
  // Phase 2 (0.48..1): bottom edge lifts from bottom to top, unveiling the incoming view.
  const rise = Math.min(1, progress / 0.52);
  const clear = Math.max(0, (progress - 0.46) / 0.54);

  const easeRise = rise < 0.5 ? 2 * rise * rise : 1 - ((-2 * rise + 2) ** 2) / 2;
  const easeClear = clear < 0.5 ? 2 * clear * clear : 1 - ((-2 * clear + 2) ** 2) / 2;

  const topY = (H + 90) - easeRise * (H + 180);
  const botY = (H + 90) - easeClear * (H + 180);

  const topAmp = WAVE_AMPLITUDE * Math.sin(rise * Math.PI);
  const botAmp = WAVE_AMPLITUDE * Math.sin(clear * Math.PI);
  const phase = progress * PHASE_SPEED;

  const frontTop = sampleEdge(topY, topAmp, phase, WAVE_CYCLES);
  const frontBot = sampleEdge(botY, botAmp, phase + 1.4, WAVE_CYCLES * 0.9);
  const backTop = sampleEdge(topY - 38 * Math.sin(rise * Math.PI), topAmp * 1.15, phase - 1.1, WAVE_CYCLES * 0.85);
  const backBot = sampleEdge(botY + 34 * Math.sin(clear * Math.PI), botAmp * 1.1, phase + 0.4, WAVE_CYCLES * 0.85);

  frontPath.setAttribute('d', bandPath(frontTop, frontBot));
  backPath.setAttribute('d', bandPath(backTop, backBot));
  crestPath.setAttribute('d', linePath(progress < 0.5 ? frontTop : frontBot));
}

function triggerWave() {
  if (busy) return;
  busy = true;

  const next = 1 - active;
  let swapped = false;
  const state = { p: 0 };

  drawWave(0);
  gsap.set(svg, { autoAlpha: 1 });

  gsap.to(state, {
    p: 1,
    duration: DURATION,
    ease: 'none',
    onUpdate() {
      drawWave(state.p);
      if (!swapped && state.p >= 0.5) {
        swapped = true;
        scenes[active].classList.remove('is-active');
        scenes[next].classList.add('is-active');
        active = next;
        document.body.classList.toggle('is-pelagic', next === 1);
        stationEl.textContent = next === 1 ? 'Tide 02 / 02 · Pelagic' : 'Tide 01 / 02 · Littoral';
        labelEl.textContent = next === 1 ? 'Wash to Littoral' : 'Wash to Pelagic';
      }
    },
    onComplete() {
      gsap.set(svg, { autoAlpha: 0 });
      busy = false;
    },
  });
}

trigger.addEventListener('click', triggerWave);
