/**
 * Iris Eye Tracker.
 *
 * A geometric pair of stylized SVG eyes tracks the pointer position independently per eye,
 * clamping each iris inside an elliptical sclera aperture with smooth exponential damping,
 * subtle brow reaction, and periodic blink intervals.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_OFFSET_X = 64; // maximum horizontal iris travel inside the sclera (SVG units)
const MAX_OFFSET_Y = 36; // maximum vertical iris travel inside the sclera (SVG units)
const TRACK_SMOOTHING = 10.5; // exponential tracking responsiveness
const BLINK_INTERVAL = 4.2; // seconds between natural eyelid blinks
const PUPIL_DILATION = 1.12; // subtle pupil scale boost when focusing nearby
const REST_GAZE = { x: 0.72, y: -0.52 }; // poised upper-right resting gaze before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('.eyes-svg');
const marker = document.querySelector('[data-marker]');
const angleEl = document.querySelector('[data-angle]');
const brows = [...document.querySelectorAll('[data-brow]')];
const topLids = [...document.querySelectorAll('[data-lid-top]')];
const botLids = [...document.querySelectorAll('[data-lid-bot]')];

const eyes = [...document.querySelectorAll('[data-eye]')].map((group) => ({
  group,
  iris: group.querySelector('[data-iris]'),
  pupil: group.querySelector('[data-pupil]'),
  cx: Number(group.dataset.cx),
  cy: Number(group.dataset.cy),
  curX: REST_GAZE.x * MAX_OFFSET_X,
  curY: REST_GAZE.y * MAX_OFFSET_Y,
  targetX: REST_GAZE.x * MAX_OFFSET_X,
  targetY: REST_GAZE.y * MAX_OFFSET_Y,
  curScale: 1,
  targetScale: 1,
}));

// Keep eyelids parked cleanly outside the sclera aperture when open
gsap.set(topLids, { y: -136 });
gsap.set(botLids, { y: 136 });

const pointer = { x: 0, y: 0, active: false };

function updateTargets() {
  if (!pointer.active) {
    eyes.forEach((eye) => {
      eye.targetX = REST_GAZE.x * MAX_OFFSET_X;
      eye.targetY = REST_GAZE.y * MAX_OFFSET_Y;
      eye.targetScale = 1;
    });
    return;
  }

  const svgRect = svg.getBoundingClientRect();
  const scaleX = 760 / Math.max(1, svgRect.width);
  const scaleY = 280 / Math.max(1, svgRect.height);
  const pxSvg = (pointer.x - svgRect.left) * scaleX;
  const pySvg = (pointer.y - svgRect.top) * scaleY;

  eyes.forEach((eye) => {
    const dx = pxSvg - eye.cx;
    const dy = pySvg - eye.cy;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const reach = Math.min(1, dist / 240);

    eye.targetX = Math.cos(angle) * MAX_OFFSET_X * reach;
    eye.targetY = Math.sin(angle) * MAX_OFFSET_Y * reach;
    eye.targetScale = 1 + (1 - reach) * (PUPIL_DILATION - 1);
  });

  const midDeg = Math.round((Math.atan2(pySvg - 144, pxSvg - 380) * 180) / Math.PI);
  const sign = midDeg >= 0 ? '+' : '';
  angleEl.textContent = `${sign}${String(midDeg).padStart(3, '0')}° · LOCK`;
}

function onPointer(clientX, clientY) {
  pointer.x = clientX;
  pointer.y = clientY;
  pointer.active = true;
  gsap.set(marker, { x: clientX, y: clientY, opacity: 0.9 });
  updateTargets();
}

stage.addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => onPointer(e.clientX, e.clientY));
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
  gsap.to(marker, { opacity: 0, duration: 0.25, overwrite: 'auto' });
  angleEl.textContent = '+036° · REST';
  updateTargets();
});

// Subtle periodic blink timeline, first blink deferred so initial frames always read open
function triggerBlink() {
  const tl = gsap.timeline();
  tl.to(topLids, { y: 4, duration: 0.11, ease: 'power2.in' }, 0)
    .to(botLids, { y: -4, duration: 0.11, ease: 'power2.in' }, 0)
    .to(topLids, { y: -136, duration: 0.17, ease: 'power2.out' }, 0.13)
    .to(botLids, { y: 136, duration: 0.17, ease: 'power2.out' }, 0.13);
}

let blinkTimer = 0;
function applyEyeFrame(dt) {
  const alpha = 1 - Math.exp(-TRACK_SMOOTHING * dt);
  let avgY = 0;

  for (let i = 0; i < eyes.length; i++) {
    const eye = eyes[i];
    eye.curX += (eye.targetX - eye.curX) * alpha;
    eye.curY += (eye.targetY - eye.curY) * alpha;
    eye.curScale += (eye.targetScale - eye.curScale) * alpha;
    avgY += eye.curY;

    gsap.set(eye.iris, { x: eye.curX, y: eye.curY });
    gsap.set(eye.pupil, { scale: eye.curScale, transformOrigin: '50% 50%' });
  }

  avgY /= eyes.length;
  gsap.set(brows, { y: avgY * 0.22 });

  blinkTimer += dt;
  if (blinkTimer >= BLINK_INTERVAL) {
    blinkTimer = 0;
    triggerBlink();
  }
}

applyEyeFrame(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  applyEyeFrame(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
