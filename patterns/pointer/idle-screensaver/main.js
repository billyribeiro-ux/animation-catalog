/**
 * Idle screensaver.
 *
 * Watches pointer, wheel, and keyboard activity against an inactivity threshold (IDLE_MS).
 * Once the studio page sits idle past IDLE_MS, an ambient full-viewport canvas screensaver
 * smoothly takes over over ENTER_MS, drawing layered drifting orbital ribbons and luminous
 * harmonic nodes. Any user input immediately dismisses the screensaver and resets the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IDLE_MS = 850; // milliseconds of stillness before the screensaver begins entering
const ENTER_MS = 1050; // milliseconds for the screensaver takeover transition
const RIBBON_COUNT = 5; // drifting luminous orbital paths
const NODE_COUNT = 26; // floating star-like harmonic nodes
// ---------------------------------------------------------------------------------------------

const saverEl = document.querySelector('[data-saver]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const idleLabel = document.querySelector('[data-idle-label]');
const idleFill = document.querySelector('[data-idle-fill]');
const clockEl = document.querySelector('[data-clock]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const ribbons = Array.from({ length: RIBBON_COUNT }, (_, i) => ({
  phase: i * 1.25,
  speed: 0.24 + i * 0.06,
  rx: 0.28 + i * 0.055,
  ry: 0.16 + (i % 3) * 0.075,
  tilt: -0.45 + i * 0.24,
  hue: i % 2 === 0 ? 'rgba(255, 146, 98,' : 'rgba(136, 184, 255,',
}));

const nodes = Array.from({ length: NODE_COUNT }, (_, i) => {
  const angle = (i / NODE_COUNT) * Math.PI * 2;
  return {
    angle,
    orbit: 0.18 + ((i * 37) % 100) / 260,
    speed: (i % 2 === 0 ? 1 : -1) * (0.12 + (i % 5) * 0.045),
    size: 1.6 + (i % 4) * 1.1,
    warm: i % 3 === 0,
  };
});

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

let startTime = performance.now();
let lastActivity = startTime;

function wake() {
  lastActivity = performance.now();
}

window.addEventListener('pointermove', wake);
window.addEventListener('pointerdown', wake);
window.addEventListener('wheel', wake, { passive: true });
window.addEventListener('keydown', wake);

function drawScreensaver(timeSec, alpha) {
  ctx.clearRect(0, 0, width, height);

  // Soft deep ambient glow backdrop.
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.55;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
  grad.addColorStop(0, '#181a28');
  grad.addColorStop(0.55, '#0c0d14');
  grad.addColorStop(1, '#06070a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Orbital harmonic ellipses.
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < ribbons.length; i++) {
    const r = ribbons[i];
    const t = timeSec * r.speed + r.phase;
    const rx = width * r.rx * (0.92 + 0.1 * Math.sin(t * 0.9));
    const ry = height * r.ry * (0.92 + 0.1 * Math.cos(t * 0.7));

    ctx.save();
    ctx.rotate(r.tilt + Math.sin(t * 0.45) * 0.28);
    ctx.beginPath();
    ctx.ellipse(
      Math.cos(t * 0.6) * 26,
      Math.sin(t * 0.5) * 18,
      rx,
      ry,
      0,
      0,
      Math.PI * 2
    );
    ctx.strokeStyle = `${r.hue} ${(0.34 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Orbiting highlight bead along each ellipse.
    const bx = Math.cos(t * 1.4) * rx + Math.cos(t * 0.6) * 26;
    const by = Math.sin(t * 1.4) * ry + Math.sin(t * 0.5) * 18;
    ctx.beginPath();
    ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = `${r.hue} ${(0.95 * alpha).toFixed(3)})`;
    ctx.fill();
    ctx.restore();
  }

  // Drifting constellation nodes.
  const minDim = Math.min(width, height);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const a = n.angle + timeSec * n.speed;
    const x = Math.cos(a) * width * n.orbit;
    const y = Math.sin(a * 1.15) * minDim * n.orbit * 0.9;
    ctx.beginPath();
    ctx.arc(x, y, n.size, 0, Math.PI * 2);
    ctx.fillStyle = n.warm
      ? `rgba(255, 165, 118, ${(0.72 * alpha).toFixed(3)})`
      : `rgba(182, 206, 255, ${(0.55 * alpha).toFixed(3)})`;
    ctx.fill();
  }
  ctx.restore();
}

function frame(now) {
  const idleFor = now - lastActivity;
  const countdownRatio = Math.min(1, idleFor / IDLE_MS);
  const remaining = Math.max(0, IDLE_MS - idleFor);

  idleFill.style.transform = `scaleX(${countdownRatio.toFixed(3)})`;
  idleLabel.textContent =
    remaining > 0 ? `STANDBY IN ${(remaining / 1000).toFixed(1)}s` : 'AMBIENT ACTIVE';

  const rawTakeover = idleFor <= IDLE_MS ? 0 : Math.min(1, (idleFor - IDLE_MS) / ENTER_MS);
  const ease = rawTakeover * rawTakeover * (3 - 2 * rawTakeover);

  saverEl.style.opacity = ease.toFixed(3);
  saverEl.style.pointerEvents = ease > 0.2 ? 'auto' : 'none';

  const elapsed = (now - startTime) / 1000;
  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(Math.floor(elapsed % 60)).padStart(2, '0');
  clockEl.textContent = `21:${mins}:${secs}`;

  if (ease > 0.005) {
    drawScreensaver(elapsed, ease);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
