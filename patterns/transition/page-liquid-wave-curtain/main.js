/**
 * Liquid wave curtain. A two-layer bezier wave climbs from the bottom edge, flattens to a
 * gentle ripple while it blankets the viewport (the page swaps underneath at the peak), then
 * recedes and drains away to reveal the next view. Both wave paths are rebuilt every tick as
 * summed sine surfaces, so the crest keeps travelling while the curtain rises and drains.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.45;        // seconds for the wave to climb the viewport
const HOLD = 0.12;        // seconds the flattened peak blankets the page while the view swaps
const RECEDE = 0.6;       // seconds for the wave to drain back down
const AMPLITUDE = 36;     // crest height in viewBox units while travelling
const PEAK_RIPPLE = 12;   // crest height the wave flattens to at the peak
const WAVELENGTHS = 1.55; // wave humps across the viewport width
const DRIFT = 2.2;        // how fast the crest texture travels sideways
// ---------------------------------------------------------------------------------------------

const wave = document.querySelector('[data-wave]');
const front = document.querySelector('[data-wave-front]');
const back = document.querySelector('[data-wave-back]');
const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');

const W = 1280; // viewBox width
const H = 720; // viewBox height
const OFFSCREEN = 760; // baseline that keeps the wave fully below the viewport
const COVERED = -(AMPLITUDE + 16); // baseline that keeps the highest trough above the top edge
let showingA = true;
let playing = false;
let swapped = false;
const proxy = { t: 0 };

const smooth = (k) => k * k * (3 - 2 * k);

function surfaceY(x, baseY, amp, phase) {
  const k = (Math.PI * 2 * WAVELENGTHS) / W;
  return baseY + amp * (Math.sin(x * k + phase) * 0.62 + Math.sin(x * k * 1.73 - phase * 1.4) * 0.38);
}

function pathFor(baseY, amp, phase) {
  const steps = 40;
  const x0 = -24;
  const span = W + 48;
  let d = `M ${x0} ${surfaceY(x0, baseY, amp, phase).toFixed(1)}`;
  for (let i = 1; i <= steps; i++) {
    const x = x0 + (span * i) / steps;
    d += ` L ${x.toFixed(1)} ${surfaceY(x, baseY, amp, phase).toFixed(1)}`;
  }
  d += ` L ${W + 24} ${H + 40} L ${x0} ${H + 40} Z`;
  return d;
}

function render(t) {
  let baseY;
  let amp;
  if (t < RISE) {
    baseY = OFFSCREEN + (COVERED - OFFSCREEN) * smooth(t / RISE);
    amp = AMPLITUDE;
  } else if (t < RISE + HOLD) {
    baseY = COVERED;
    amp = AMPLITUDE + (PEAK_RIPPLE - AMPLITUDE) * ((t - RISE) / HOLD);
  } else {
    const k = Math.min(1, (t - RISE - HOLD) / RECEDE);
    baseY = COVERED + (OFFSCREEN - COVERED) * smooth(k);
    amp = PEAK_RIPPLE + (AMPLITUDE - PEAK_RIPPLE) * Math.min(1, k / 0.45);
  }
  const phase = t * DRIFT * 2.4;
  front.setAttribute('d', pathFor(baseY, amp, phase));
  back.setAttribute('d', pathFor(baseY + 30, amp * 0.78, phase * 0.8 + 1.9));
  if (!swapped && t >= RISE) {
    swapped = true;
    showingA = !showingA;
    gsap.set(viewA, { autoAlpha: showingA ? 1 : 0 });
    gsap.set(viewB, { autoAlpha: showingA ? 0 : 1 });
  }
}

function swap() {
  if (playing) return;
  playing = true;
  swapped = false;
  proxy.t = 0;
  render(0);
  gsap.set(wave, { autoAlpha: 1 });
  const total = RISE + HOLD + RECEDE;
  gsap
    .timeline({
      onComplete() {
        gsap.set(wave, { autoAlpha: 0 });
        playing = false;
      },
    })
    .to(proxy, { t: total, duration: total, ease: 'none', onUpdate: () => render(proxy.t) });
}

document.querySelectorAll('[data-swap]').forEach((btn) => btn.addEventListener('click', swap));
render(0);
