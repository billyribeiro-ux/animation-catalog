/**
 * Marquee speed: two counter-scrolling typographic rows accelerate, reverse and lean in
 * response to the pointer's horizontal position across the stage.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SPEED = 110; // resting speed in px/s
const MAX_BOOST = 420; // additional speed in px/s at the left/right edges
const SPEED_LERP = 0.08; // velocity smoothing per frame
const MAX_SKEW = 8; // maximum horizontal skew in degrees
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const rows = [...document.querySelectorAll('[data-row]')].map((el) => ({
  el,
  dir: Number(el.dataset.row),
  x: 0,
  width: 1,
}));
const speedReadout = document.querySelector('[data-speed]');
const posReadout = document.querySelector('[data-pos]');
const thumb = document.querySelector('[data-thumb]');

let targetSpeed = BASE_SPEED;
let currentSpeed = BASE_SPEED;
let pointerNorm = 0;
let hovered = false;
let lastTime = performance.now();

function measure() {
  rows.forEach((row) => {
    const firstTrack = row.el.firstElementChild;
    row.width = firstTrack ? firstTrack.offsetWidth : window.innerWidth;
  });
}

stage.addEventListener('pointerenter', () => {
  hovered = true;
});

stage.addEventListener('pointerleave', () => {
  hovered = false;
  pointerNorm = 0;
  targetSpeed = BASE_SPEED;
});

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointerNorm = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  // Bias slightly so hovering the exact center still cruises briskly
  const drive = Math.abs(pointerNorm) < 0.08 ? 0.55 : pointerNorm;
  targetSpeed = drive * MAX_BOOST + Math.sign(drive || 1) * BASE_SPEED;
});

new ResizeObserver(measure).observe(stage);
measure();

function tick(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Gentle velocity modulation while hovered so resting center hover stays lively
  const hoverMod = hovered ? Math.sin(now * 0.003) * 45 : 0;
  currentSpeed += (targetSpeed + hoverMod - currentSpeed) * SPEED_LERP;

  const skew = gsap.utils.clamp(-MAX_SKEW, MAX_SKEW, (currentSpeed / MAX_BOOST) * MAX_SKEW);

  rows.forEach((row) => {
    row.x -= currentSpeed * row.dir * dt;
    if (row.x <= -row.width) row.x += row.width;
    if (row.x > 0) row.x -= row.width;
    gsap.set(row.el, { x: row.x, skewX: -skew * row.dir });
  });

  const sign = currentSpeed >= 0 ? '+' : '';
  speedReadout.textContent = `${sign}${Math.round(currentSpeed)} px/s`;
  posReadout.textContent = pointerNorm.toFixed(2);
  thumb.style.left = `${(pointerNorm * 0.5 + 0.5) * 100}%`;

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
