/**
 * Aperture hex iris close: draws a six-blade mechanical hexagonal camera iris on a 2D canvas
 * that twists shut to the viewport center, swaps the underlying scene at full closure, and
 * unwinds wide open past the viewport corners.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_DURATION = 0.5; // seconds for the hexagonal iris to close to center
const HOLD_DURATION = 0.08; // brief shutter-lock beat while the frame advances
const OPEN_DURATION = 0.55; // seconds for the hexagonal iris to open wide
const BLADES = 6; // number of interlocking aperture leaves
const TWIST_RAD = 0.58; // radians the iris ring rotates while closing
const EASE = 'power2.inOut'; // mechanical iris opening/closing curve
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const views = [...document.querySelectorAll('[data-view]')];
const trigger = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = window.innerWidth;
let height = window.innerHeight;
let maxRadius = Math.hypot(width / 2, height / 2) * 1.24;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  maxRadius = Math.hypot(width / 2, height / 2) * 1.24;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const labels = ['Advance to Frame 02', 'Return to Frame 01'];
const iris = { open: 1 }; // 1 = fully open (invisible), 0 = fully closed at center
let current = 0;
let activeTimeline = null;

function setActiveView(index) {
  views.forEach((v, i) => v.classList.toggle('is-active', i === index));
  label.textContent = labels[index];
}

function drawIris() {
  ctx.clearRect(0, 0, width, height);
  if (iris.open >= 0.998) return;

  const cx = width / 2;
  const cy = height / 2;
  const r = Math.max(0, iris.open * maxRadius);
  const rot = (1 - iris.open) * TWIST_RAD - Math.PI / 6;
  const reach = maxRadius * 1.65;

  // Compute the 6 vertices of the central hexagonal opening.
  const verts = [];
  for (let i = 0; i < BLADES; i++) {
    const a = rot + (i * Math.PI * 2) / BLADES;
    verts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }

  // Clip strictly to the region outside the central hexagon so the blades frame it cleanly.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  if (r > 0.5) {
    ctx.moveTo(verts[0][0], verts[0][1]);
    for (let i = 1; i < BLADES; i++) ctx.lineTo(verts[i][0], verts[i][1]);
    ctx.closePath();
  }
  ctx.clip('evenodd');

  // Draw the 6 overlapping metallic aperture blade facets with alternating brushed tone.
  const bladeTones = ['#14161c', '#1a1d25', '#161920', '#1d212a', '#15181f', '#1b1f28'];
  for (let i = 0; i < BLADES; i++) {
    const v0 = verts[i];
    const v1 = verts[(i + 1) % BLADES];
    const dirA = rot + (i * Math.PI * 2) / BLADES + Math.PI / 2 + Math.PI / BLADES;
    const dirB = rot + ((i + 1) * Math.PI * 2) / BLADES + Math.PI / 2 + Math.PI / BLADES;

    const pA = [v0[0] + Math.cos(dirA) * reach, v0[1] + Math.sin(dirA) * reach];
    const pB = [v1[0] + Math.cos(dirB) * reach, v1[1] + Math.sin(dirB) * reach];

    ctx.beginPath();
    ctx.moveTo(v0[0], v0[1]);
    ctx.lineTo(v1[0], v1[1]);
    ctx.lineTo(pB[0], pB[1]);
    ctx.lineTo(pA[0], pA[1]);
    ctx.closePath();
    ctx.fillStyle = bladeTones[i % bladeTones.length];
    ctx.fill();

    // Specular brass/steel chamfer line along each interlocking blade seam.
    ctx.beginPath();
    ctx.moveTo(v0[0], v0[1]);
    ctx.lineTo(pA[0], pA[1]);
    ctx.strokeStyle = 'rgba(223, 176, 100, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Subtle concentric engraved lens barrel rings on the closed blades.
  const ringR = Math.min(width, height) * 0.34;
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(223, 176, 100, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Crisp metallic brass rim tracing the inner hexagonal aperture opening.
  if (r > 1) {
    ctx.beginPath();
    ctx.moveTo(verts[0][0], verts[0][1]);
    for (let i = 1; i < BLADES; i++) ctx.lineTo(verts[i][0], verts[i][1]);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(223, 176, 100, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function runIrisTransition() {
  if (activeTimeline) activeTimeline.kill();

  const next = current === 0 ? 1 : 0;
  iris.open = 1;
  drawIris();

  const openAt = CLOSE_DURATION + HOLD_DURATION;

  activeTimeline = gsap.timeline({
    onComplete() {
      iris.open = 1;
      ctx.clearRect(0, 0, width, height);
      activeTimeline = null;
    },
  });

  // Close the six hexagonal blades smoothly to center.
  activeTimeline.to(
    iris,
    {
      open: 0,
      duration: CLOSE_DURATION,
      ease: EASE,
      onUpdate: drawIris,
    },
    0,
  );

  // Swap the underlying view while the shutter is closed.
  activeTimeline.call(
    () => {
      current = next;
      setActiveView(current);
    },
    null,
    CLOSE_DURATION + HOLD_DURATION * 0.5,
  );

  // Open the hexagonal aperture wide to reveal the incoming frame.
  activeTimeline.to(
    iris,
    {
      open: 1,
      duration: OPEN_DURATION,
      ease: EASE,
      onUpdate: drawIris,
    },
    openAt,
  );
}

trigger.addEventListener('click', runIrisTransition);
window.addEventListener('resize', () => {
  resize();
  drawIris();
});
resize();
