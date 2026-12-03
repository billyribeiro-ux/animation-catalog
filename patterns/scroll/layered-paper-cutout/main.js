/**
 * Layered paper cutout: five concentric sculpted paper-cutout depth frames expand outward
 * at staggered parallax multipliers on scroll, revealing a glowing warm inner sanctuary.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.75; // seconds the cutout parallax lags behind scroll
const LAYERS = [
  // Outermost (frontmost, largest aperture, expands fastest) -> Innermost (smallest aperture)
  { rx: 520, ry: 318, lobes: 6, amp: 24, phase: 0.1, fill: '#15202b', edge: 'rgba(180,210,235,0.22)', maxScale: 4.8 },
  { rx: 416, ry: 256, lobes: 7, amp: 20, phase: 0.6, fill: '#223647', edge: 'rgba(205,222,240,0.25)', maxScale: 4.1 },
  { rx: 318, ry: 198, lobes: 6, amp: 17, phase: 1.2, fill: '#3d475e', edge: 'rgba(232,208,216,0.28)', maxScale: 3.5 },
  { rx: 226, ry: 144, lobes: 8, amp: 13, phase: 0.4, fill: '#7a4848', edge: 'rgba(255,204,178,0.34)', maxScale: 3.0 },
  { rx: 142, ry: 94, lobes: 6, amp: 9, phase: 1.0, fill: '#c87342', edge: 'rgba(255,232,190,0.46)', maxScale: 2.65 },
];
const PARALLAX_ROTATE = 14; // subtle counter-rotation per layer in degrees as frames expand
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const stack = document.querySelector('[data-stack]');
const sun = document.querySelector('[data-sun]');
const coreCopy = document.querySelector('[data-core-copy]');
const openingTitle = document.querySelector('[data-opening-title]');
const depthReadout = document.querySelector('[data-depth-readout]');
const pctEl = document.querySelector('[data-pct]');

function buildOrganicAperture(cx, cy, rx, ry, lobes, amp, phase) {
  const steps = 96;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + (amp / Math.min(rx, ry)) * Math.sin(a * lobes + phase);
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

const outerRect = 'M -1200 -900 H 2480 V 1620 H -1200 Z';

const layerEls = LAYERS.map((cfg, i) => {
  const wrap = document.createElement('div');
  wrap.className = 'cutout-layer';
  wrap.style.zIndex = String(LAYERS.length - i + 2);

  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1280 720');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');

  const hole = buildOrganicAperture(640, 360, cfg.rx, cfg.ry, cfg.lobes, cfg.amp, cfg.phase);

  // Offset soft paper shadow cast onto the deeper layer behind.
  const shadow = document.createElementNS(SVG_NS, 'path');
  shadow.setAttribute('d', `${outerRect} ${hole}`);
  shadow.setAttribute('fill-rule', 'evenodd');
  shadow.setAttribute('fill', 'rgba(7, 9, 14, 0.42)');
  shadow.setAttribute('transform', 'translate(0, 12)');

  const sheet = document.createElementNS(SVG_NS, 'path');
  sheet.setAttribute('d', `${outerRect} ${hole}`);
  sheet.setAttribute('fill-rule', 'evenodd');
  sheet.setAttribute('fill', cfg.fill);

  // Highlighted cut-paper inner bevel.
  const rim = document.createElementNS(SVG_NS, 'path');
  rim.setAttribute('d', hole);
  rim.setAttribute('fill', 'none');
  rim.setAttribute('stroke', cfg.edge);
  rim.setAttribute('stroke-width', '2');

  svg.append(shadow, sheet, rim);
  wrap.appendChild(svg);
  stack.appendChild(wrap);

  return { wrap, cfg };
});

const state = { progress: 0 };

function apply(p) {
  const eased = Math.pow(p, 1.08);
  layerEls.forEach(({ wrap, cfg }, i) => {
    const scale = 1 + (cfg.maxScale - 1) * eased;
    const rot = (i % 2 === 0 ? 1 : -1) * PARALLAX_ROTATE * p * (1 - i * 0.14);
    const fadeStart = 0.72 + i * 0.07;
    const alpha = i < LAYERS.length - 1 && p > fadeStart ? Math.max(0, 1 - (p - fadeStart) / 0.22) : 1;
    gsap.set(wrap, { scale, rotation: rot, autoAlpha: alpha });
  });

  gsap.set(sun, { scale: 0.85 + p * 1.35, opacity: 0.85 + p * 0.15 });
  gsap.set(openingTitle, { autoAlpha: Math.max(0, 1 - p * 3.8), y: -p * 24 });

  const copyT = Math.max(0, Math.min(1, (p - 0.52) / 0.36));
  gsap.set(coreCopy, { autoAlpha: copyT, y: (1 - copyT) * 26, scale: 0.94 + copyT * 0.06 });

  depthReadout.textContent = `DEPTH ${(p * LAYERS.length).toFixed(2)} / ${LAYERS.length} PLANES`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

apply(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
