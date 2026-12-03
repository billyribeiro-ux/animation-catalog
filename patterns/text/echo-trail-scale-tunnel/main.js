/**
 * Echo trail scale tunnel: places nested outlined SVG copies of a display word along a
 * logarithmic depth progression so each ring accelerates outward from the vanishing point
 * at constant perceived perspective speed.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'ECHO'; // uppercase word repeated through the tunnel
const RING_COUNT = 18; // number of nested outlined copies visible simultaneously
const TUNNEL_SPEED = 0.28; // full tunnel cycles traversed per second
const MIN_SCALE = 0.12; // starting scale at the central vanishing point
const MAX_SCALE = 5.4; // exiting scale as rings zoom past the viewport edges
const SWAY_RADIUS = 42; // gentle curved tunnel drift in SVG units
const ACCENT_EVERY = 3; // every Nth ring glows in accent vermilion
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const group = document.querySelector('[data-tunnel]');
const coreWord = document.querySelector('[data-core]');
const depthEl = document.querySelector('[data-depth]');
const velEl = document.querySelector('[data-vel]');

coreWord.textContent = WORD;

const rings = [];
for (let i = 0; i < RING_COUNT; i++) {
  const el = document.createElementNS(SVG_NS, 'text');
  el.setAttribute('class', 'tunnel-ring');
  el.setAttribute('x', '640');
  el.setAttribute('y', '360');
  el.textContent = WORD;
  group.appendChild(el);
  rings.push({ el, accent: i % ACCENT_EVERY === 0, index: i });
}

const scaleRatio = MAX_SCALE / MIN_SCALE;
const startTime = performance.now();

function update() {
  const elapsed = (performance.now() - startTime) / 1000;
  const speedMod = 1 + 0.14 * Math.sin(elapsed * 1.1);
  const progressBase = elapsed * TUNNEL_SPEED;

  rings.forEach(({ el, accent, index }) => {
    const p = (index / RING_COUNT + progressBase) % 1;
    // Exponential scale produces constant visual velocity through 3D perspective.
    const scale = MIN_SCALE * Math.pow(scaleRatio, p);

    // Smooth fade-in from vanishing point and fade-out at foreground exit.
    const fadeIn = Math.min(1, p / 0.18);
    const fadeOut = Math.min(1, (1 - p) / 0.16);
    const alpha = Math.max(0, fadeIn * fadeOut);

    // Subtle sinusoidal tunnel curvature diminishing as rings approach the viewer.
    const curve = 1 - p;
    const dx = Math.sin(elapsed * 0.9 + p * 4.2) * SWAY_RADIUS * curve;
    const dy = Math.cos(elapsed * 0.7 + p * 3.6) * (SWAY_RADIUS * 0.55) * curve;
    const rot = Math.sin(elapsed * 0.65 + p * 2.8) * 6.5 * curve;

    el.setAttribute(
      'transform',
      `translate(${(640 + dx).toFixed(1)} ${(360 + dy).toFixed(1)}) rotate(${rot.toFixed(2)}) scale(${scale.toFixed(4)}) translate(-640 -360)`
    );

    const strokeW = (1.6 / Math.pow(scale, 0.38)) * (accent ? 1.25 : 0.95);
    el.setAttribute('stroke', accent ? '#ff521b' : '#f4f1ea');
    el.setAttribute('stroke-width', strokeW.toFixed(2));
    el.setAttribute('opacity', (alpha * (accent ? 0.95 : 0.62)).toFixed(3));
  });

  // Gentle pulse on the central vanishing-point core word.
  const coreScale = 0.14 + 0.025 * Math.sin(elapsed * 2.4);
  coreWord.setAttribute(
    'transform',
    `translate(640 360) scale(${coreScale.toFixed(4)}) translate(-640 -360)`
  );

  velEl.textContent = `${speedMod.toFixed(2)}×`;
  depthEl.textContent = String(Math.floor(elapsed * 120) % 999).padStart(3, '0');
}

update();
gsap.ticker.add(update);
