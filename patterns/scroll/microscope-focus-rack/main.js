/**
 * Microscope focus rack: vertical scroll turns a calibrated optical micrometer knob, racking
 * depth-of-field focus cleanly across three stacked specimen planes by modulating optical blur,
 * parallax scale, and sharpness readouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the lens rack lags behind scroll
const MAX_BLUR_PX = 16; // maximum Gaussian bokeh blur when a layer is far from focal plane
const Z_RANGE_UM = 36; // half-range in micrometers (+36 to -36 µm)
const PLANES = [
  { z: 0.0, label: 'LOCKED · SURFACE', color: '#5ce1e6' },
  { z: 0.5, label: 'LOCKED · VASCULAR', color: '#a4f56a' },
  { z: 1.0, label: 'LOCKED · MINERAL', color: '#f06595' },
];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const spokesGroup = document.querySelector('[data-diatom-spokes]');
const layers = [0, 1, 2].map((i) => document.querySelector(`[data-layer="${i}"]`));
const planeCards = [0, 1, 2].map((i) => document.querySelector(`[data-plane-card="${i}"]`));
const sharpEls = [0, 1, 2].map((i) => document.querySelector(`[data-sharp="${i}"]`));
const focusRing = document.querySelector('[data-focus-ring]');
const zValEl = document.querySelector('[data-z-val]');
const needleEl = document.querySelector('[data-needle]');
const lockBadgeEl = document.querySelector('[data-lock-badge]');

// Build radial diatom spokes & micro-pores on Plane I.
for (let i = 0; i < 24; i++) {
  const rad = (i * 15 * Math.PI) / 180;
  const line = document.createElementNS(NS, 'line');
  line.setAttribute('x1', (250 + Math.cos(rad) * 24).toFixed(1));
  line.setAttribute('y1', (250 + Math.sin(rad) * 24).toFixed(1));
  line.setAttribute('x2', (250 + Math.cos(rad) * 140).toFixed(1));
  line.setAttribute('y2', (250 + Math.sin(rad) * 140).toFixed(1));
  line.setAttribute('stroke-width', i % 2 === 0 ? '1.6' : '0.8');
  line.setAttribute('opacity', i % 2 === 0 ? '0.9' : '0.45');
  spokesGroup.appendChild(line);

  if (i % 2 === 0) {
    const pore = document.createElementNS(NS, 'circle');
    pore.setAttribute('cx', (250 + Math.cos(rad) * 106).toFixed(1));
    pore.setAttribute('cy', (250 + Math.sin(rad) * 106).toFixed(1));
    pore.setAttribute('r', '5');
    pore.setAttribute('fill', 'rgba(92,225,230,0.35)');
    spokesGroup.appendChild(pore);
  }
}

function render(progress) {
  let sharpestIdx = 0;
  let bestSharpness = -1;

  PLANES.forEach((plane, idx) => {
    const signedDist = progress - plane.z;
    const dist = Math.abs(signedDist);
    // Optical blur rises steeply away from the focal plane.
    const blur = Math.min(MAX_BLUR_PX, dist * 2.35 * MAX_BLUR_PX);
    const sharpness = Math.max(0, 1 - dist * 2.1);
    // Foreground layers subtly expand as focus moves deeper; deeper layers shrink slightly until reached.
    const scale = 1 + signedDist * 0.16;
    const opacity = 0.14 + sharpness * 0.86;

    layers[idx].style.filter = `blur(${blur.toFixed(2)}px)`;
    layers[idx].style.opacity = opacity.toFixed(3);
    gsap.set(layers[idx], { scale, rotate: signedDist * 6 });

    sharpEls[idx].textContent = `${Math.round(sharpness * 100)}%`;
    if (sharpness > bestSharpness) {
      bestSharpness = sharpness;
      sharpestIdx = idx;
    }
  });

  planeCards.forEach((card, idx) => card.classList.toggle('active', idx === sharpestIdx));

  const zUm = Z_RANGE_UM - progress * (Z_RANGE_UM * 2);
  const sign = zUm > 0.05 ? '+' : zUm < -0.05 ? '-' : ' ';
  zValEl.textContent = `${sign}${Math.abs(zUm).toFixed(1).padStart(4, '0')} µm`;
  needleEl.style.top = `${(progress * 100).toFixed(1)}%`;
  needleEl.style.background = PLANES[sharpestIdx].color;
  needleEl.style.boxShadow = `0 0 14px ${PLANES[sharpestIdx].color}`;

  lockBadgeEl.textContent = PLANES[sharpestIdx].label;
  lockBadgeEl.style.color = PLANES[sharpestIdx].color;

  focusRing.setAttribute('transform', `rotate(${(progress * 240).toFixed(2)} 280 280)`);
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
