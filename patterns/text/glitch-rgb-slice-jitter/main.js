/**
 * Glitch RGB slice jitter: clones the display headline into clipped horizontal bands for
 * cyan, magenta and shifted white channels, triggering periodic multi-slice tears and RGB
 * offsets on a deterministic clock before snapping back to a crisp lock.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 2.6; // seconds per full burst-and-lock cycle
const BURST_WINDOW = 1.65; // seconds within each cycle spent actively glitching
const SLICE_COUNT = 6; // horizontal slice bands created across the headline
const MAX_RGB_SHIFT = 34; // maximum horizontal px displacement for cyan/magenta slices
const JITTER_RATE = 18; // discrete glitch steps per second during a burst
const BEAM_PERIOD = 3.2; // seconds for the scanline beam to sweep vertically
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-glitch]');
const base = document.querySelector('[data-base]');
const beam = document.querySelector('[data-beam]');
const dotEl = document.querySelector('[data-dot]');
const stateEl = document.querySelector('[data-state]');
const frameEl = document.querySelector('[data-frame]');
const offsetEl = document.querySelector('[data-offset]');
const phaseEl = document.querySelector('[data-phase]');

// Deterministic pseudo-random helper so every step produces varied yet reproducible slices.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const slices = [];
for (let i = 0; i < SLICE_COUNT; i++) {
  const role = i % 3 === 0 ? 'cyan' : i % 3 === 1 ? 'magenta' : 'white';
  const layer = document.createElement('div');
  layer.className = `slice-layer ${role}`;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = base.outerHTML;
  layer.firstElementChild.removeAttribute('data-base');
  wrap.appendChild(layer);
  slices.push({ el: layer, role, index: i });
}

const tears = [];
for (let i = 0; i < 3; i++) {
  const bar = document.createElement('div');
  bar.className = 'tear-bar';
  bar.setAttribute('aria-hidden', 'true');
  wrap.appendChild(bar);
  tears.push(bar);
}

let frameCount = 0;
const startTime = performance.now();

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  frameCount += 1;

  // Sweep the subtle scanline beam smoothly across the viewport.
  const beamProgress = (elapsed % BEAM_PERIOD) / BEAM_PERIOD;
  gsap.set(beam, { y: beamProgress * window.innerHeight });

  // Offset initial clock so frame 0 lands near the onset of a glitch burst.
  const cycleTime = (elapsed + 0.35) % CYCLE_DURATION;
  const inBurst = cycleTime < BURST_WINDOW;

  // Envelope rises sharply at burst start, peaks mid-burst, and snaps crisp at burst end.
  let intensity = 0;
  if (inBurst) {
    const p = cycleTime / BURST_WINDOW;
    intensity = Math.sin(p * Math.PI) * 0.85 + 0.25;
  }

  const step = Math.floor(elapsed * JITTER_RATE);
  let peakOffset = 0;

  if (inBurst) {
    const baseJitter = (hash(step * 3.1) - 0.5) * 6 * intensity;
    gsap.set(base, { x: baseJitter, skewX: (hash(step * 7.3) - 0.5) * 3.5 * intensity });

    slices.forEach(({ el, role, index }) => {
      const seed = step * 19 + index * 37;
      const bandTop = Math.round(hash(seed + 1) * 82);
      const bandHeight = Math.round(7 + hash(seed + 2) * 17);
      const bandBottom = Math.max(0, 100 - bandTop - bandHeight);

      const dir = role === 'cyan' ? -1 : role === 'magenta' ? 1 : hash(seed + 3) > 0.5 ? 1 : -1;
      const mag = (0.35 + hash(seed + 4) * 0.85) * MAX_RGB_SHIFT * intensity;
      const dx = dir * mag;
      const dy = (hash(seed + 5) - 0.5) * 5 * intensity;
      peakOffset = Math.max(peakOffset, Math.abs(dx));

      el.style.clipPath = `inset(${bandTop}% 0 ${bandBottom}% 0)`;
      gsap.set(el, {
        x: dx,
        y: dy,
        opacity: role === 'white' ? 0.92 : 0.82,
      });
    });

    tears.forEach((bar, i) => {
      const seed = step * 29 + i * 13;
      const show = hash(seed) > 0.35;
      const topPct = 10 + hash(seed + 1) * 80;
      const dx = (hash(seed + 2) - 0.5) * 48;
      gsap.set(bar, {
        top: `${topPct}%`,
        x: dx,
        scaleX: 0.45 + hash(seed + 3) * 0.55,
        opacity: show ? 0.85 * intensity : 0,
      });
    });

    dotEl.classList.add('glitching');
    stateEl.textContent = 'SLICE TEAR // RE-SYNC';
    phaseEl.textContent = `${(91.4 + hash(step) * 6.8).toFixed(2)}%`;
  } else {
    gsap.set(base, { x: 0, skewX: 0 });
    slices.forEach(({ el }) => {
      gsap.set(el, { x: 0, y: 0, opacity: 0 });
    });
    tears.forEach((bar) => {
      gsap.set(bar, { opacity: 0 });
    });
    dotEl.classList.remove('glitching');
    stateEl.textContent = 'SYNC LOCKED';
    phaseEl.textContent = '99.98%';
  }

  frameEl.textContent = String(frameCount).padStart(4, '0');
  offsetEl.textContent = `${peakOffset.toFixed(1).padStart(4, '0')}PX`;
}

update();
gsap.ticker.add(update);
