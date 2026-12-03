/**
 * Center-expanding hexagonal iris mask transition. Computes a true regular hexagon in
 * viewport pixel coordinates, expanding from radius 0 to full viewport coverage while
 * rotating 30 degrees to unveil the incoming view inside a luminous polygonal hairline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.65; // seconds for the hexagonal iris to expand across the viewport
const ROTATION_DEG = 30; // degrees the hexagon rotates while opening
const START_ANGLE_DEG = -30; // initial orientation in degrees before expansion
const INCOMING_SCALE = 1.07; // gentle zoom-out settle on the revealed view
const EASE = 'power1.inOut';
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');
const rimSvg = document.querySelector('[data-rim]');
const hexStroke = document.querySelector('[data-hex-stroke]');

const LABELS = ['Open Calibre 02', 'Return to Calibre 01'];

let current = 0;
let busy = false;

function hexVertices(radius, angleDeg) {
  const cx = window.innerWidth * 0.5;
  const cy = window.innerHeight * 0.5;
  const baseRad = (angleDeg * Math.PI) / 180;
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const theta = baseRad + (i * Math.PI) / 3;
    pts.push([cx + Math.cos(theta) * radius, cy + Math.sin(theta) * radius]);
  }
  return pts;
}

function setResting(activeIndex) {
  const other = (activeIndex + 1) % slides.length;
  slides[activeIndex].style.zIndex = '2';
  slides[activeIndex].style.clipPath = 'none';
  slides[other].style.zIndex = '1';
  slides[other].style.clipPath = 'polygon(50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%, 50% 50%)';
  hexStroke.setAttribute('stroke-opacity', '0');
  label.textContent = LABELS[activeIndex];
}

function syncSvgSize() {
  rimSvg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
}

function expandHex() {
  if (busy) return;
  busy = true;
  syncSvgSize();

  const next = (current + 1) % slides.length;
  const outgoing = slides[current];
  const incoming = slides[next];

  // Circumradius needed so the inscribed circle clears the viewport corners at any angle.
  const halfDiag = Math.hypot(window.innerWidth * 0.5, window.innerHeight * 0.5);
  const maxRadius = halfDiag / Math.cos(Math.PI / 6) + 12;

  outgoing.style.zIndex = '1';
  outgoing.style.clipPath = 'none';
  incoming.style.zIndex = '3';
  gsap.set(incoming, { scale: INCOMING_SCALE });

  const state = { radius: 0, angle: START_ANGLE_DEG };

  const applyMask = () => {
    const pts = hexVertices(state.radius, state.angle);
    incoming.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`;
    hexStroke.setAttribute('points', pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
  };
  applyMask();

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      gsap.set(incoming, { scale: 1 });
      setResting(current);
      busy = false;
    },
  });

  tl.to(state, { radius: maxRadius, angle: START_ANGLE_DEG + ROTATION_DEG, duration: DURATION, ease: EASE, onUpdate: applyMask }, 0);
  tl.to(incoming, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0);
  tl.to(hexStroke, { attr: { 'stroke-opacity': 0.95 }, duration: 0.2, ease: 'power1.out' }, 0);
  tl.to(hexStroke, { attr: { 'stroke-opacity': 0 }, duration: 0.35, ease: 'power1.in' }, DURATION - 0.35);
}

syncSvgSize();
setResting(current);
window.addEventListener('resize', syncSvgSize);
trigger.addEventListener('click', expandHex);
