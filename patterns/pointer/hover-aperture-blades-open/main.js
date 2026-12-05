/**
 * Mechanical iris. Nine blades are drawn once as curved SVG wedges, each rotated around the
 * optical axis by its slot angle; opening slides every blade outward along its own radius
 * while the group swirls a few degrees, so the polygonal aperture grows the way a real
 * one does. A warm glow behind the blades widens with the opening, and the whole lens
 * leans gently toward the pointer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLADES = 9; // blades around the ring
const OPEN_TRAVEL = 150; // px each blade slides outward at full open (viewBox units)
const SWIRL = -24; // extra degrees every blade rotates through at full open
const OPEN_RATE = 0.11; // fraction of the remaining opening covered each frame
const CLOSE_RATE = 0.04; // slower: the iris eases shut after the pointer leaves
const PARALLAX = 14; // px the lens leans toward the pointer
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const STEP = 360 / BLADES;
const EDGE = 15; // distance of a blade edge from centre when closed

const wrap = document.querySelector('[data-lens]');
const bladesG = document.querySelector('[data-blades]');
const glow = document.querySelector('[data-glow]');
const ambience = document.querySelector('[data-ambience]');
const apertureOut = document.querySelector('[data-aperture]');

const bladeEls = [];
for (let i = 0; i < BLADES; i++) {
  const g = document.createElementNS(SVG_NS, 'g');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', `M -430 ${EDGE + 26} Q 0 ${EDGE - 10} 430 ${EDGE + 26} L 430 470 L -430 470 Z`);
  path.setAttribute('fill', 'url(#bladeGrad)');
  path.setAttribute('stroke', 'rgba(8, 9, 12, 0.6)');
  path.setAttribute('stroke-width', '1.4');
  g.appendChild(path);
  bladesG.appendChild(g);
  bladeEls.push(g);
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const map = (v, a, b, c, d) => c + ((v - a) * (d - c)) / (b - a);

let px = -9999;
let py = -9999;
let seen = false;
let open = 0;
let leanX = 0;
let leanY = 0;
const fStops = [16, 11, 8, 5.6, 4, 2.8, 2, 1.4, 1.2];

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  seen = true;
});

function frame() {
  const rect = wrap.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const d = Math.hypot(px - cx, py - cy);
  const hovered = seen && d < rect.width * 0.72;

  // Near the centre the iris opens fully; toward the rim it only parts.
  const target = hovered ? clamp(map(d, rect.width * 0.08, rect.width * 0.62, 1, 0.55), 0.55, 1) : 0;
  open += (target - open) * (target > open ? OPEN_RATE : CLOSE_RATE);

  const tx = seen ? clamp(((cx - px) / window.innerWidth) * PARALLAX, -PARALLAX, PARALLAX) : 0;
  const tY = seen ? clamp(((cy - py) / window.innerHeight) * PARALLAX, -PARALLAX, PARALLAX) : 0;
  leanX += (tx - leanX) * 0.1;
  leanY += (tY - leanY) * 0.1;
  wrap.style.transform = `translate(${leanX.toFixed(2)}px, ${leanY.toFixed(2)}px) rotateX(${(-leanY * 0.5).toFixed(2)}deg) rotateY(${leanX.toFixed(2)}deg)`;

  const swirl = SWIRL * open;
  const travel = OPEN_TRAVEL * open;
  for (let i = 0; i < BLADES; i++) {
    bladeEls[i].setAttribute('transform', `rotate(${(i * STEP + swirl).toFixed(2)}) translate(0 ${travel.toFixed(2)})`);
  }
  glow.setAttribute('r', (24 + open * 184).toFixed(1));
  glow.setAttribute('opacity', (0.2 + open * 0.8).toFixed(3));
  ambience.style.opacity = (0.1 + open * 0.62).toFixed(3);

  const stop = fStops[Math.min(fStops.length - 1, Math.round((1 - open) * (fStops.length - 1)))];
  apertureOut.textContent = `ƒ/${stop}`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
