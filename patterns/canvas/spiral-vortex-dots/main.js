/**
 * Spiral vortex dots. Arranges glowing dot sprites along logarithmic spiral arms that spin
 * continuously inward toward a quiet dark center, tapering smoothly in radius, size, and
 * opacity with zero per-frame allocations.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARMS = 12; // number of logarithmic spiral arms
const DOTS_PER_ARM = 48; // glowing dots distributed along each arm
const SPIRAL_TWIST = 3.4; // total angular wrap in radians from core to outer rim
const INWARD_SPEED = 0.22; // radial inward flow cycles per second
const SPIN_SPEED = 0.48; // global angular rotation in radians per second
const CENTER_X = 0.61; // vortex eye x (fraction of viewport width)
const CENTER_Y = 0.5; // vortex eye y (fraction of viewport height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-render two soft luminous dot sprites (periwinkle-indigo & warm violet-pearl).
function makeDotSprite(core, mid, outer) {
  const s = 44;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const h = s / 2;
  const g = octx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, core);
  g.addColorStop(0.26, mid);
  g.addColorStop(0.6, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
}

const indigoDot = makeDotSprite(
  'rgba(245, 246, 255, 1)',
  'rgba(154, 152, 255, 0.85)',
  'rgba(96, 84, 224, 0.2)',
);
const roseDot = makeDotSprite(
  'rgba(255, 242, 252, 1)',
  'rgba(218, 152, 255, 0.82)',
  'rgba(154, 76, 206, 0.18)',
);

let width = 1;
let height = 1;
let rMin = 24;
let rMax = 440;
let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const minSide = Math.min(width, height);
  rMin = minSide * 0.055;
  rMax = Math.max(width, height) * 0.56;

  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  bgGrad = ctx.createRadialGradient(cx, cy, rMin * 0.7, cx, cy, rMax);
  bgGrad.addColorStop(0, '#040408');
  bgGrad.addColorStop(0.24, '#0b0a18');
  bgGrad.addColorStop(0.65, '#090914');
  bgGrad.addColorStop(1, '#05050a');
}

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function render(elapsed) {
  const t = elapsed;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  const ratio = rMax / rMin;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle logarithmic guide filaments behind the dot arms.
  ctx.strokeStyle = 'rgba(154, 152, 255, 0.065)';
  ctx.lineWidth = 1;
  for (let arm = 0; arm < ARMS; arm++) {
    const baseA = (arm / ARMS) * Math.PI * 2 + t * SPIN_SPEED;
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const u = s / 40;
      const rad = rMin * Math.pow(ratio, u);
      const a = baseA + u * SPIRAL_TWIST;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Luminous dots gliding steadily inward along each logarithmic arm.
  ctx.globalCompositeOperation = 'lighter';
  const flow = t * INWARD_SPEED;

  for (let arm = 0; arm < ARMS; arm++) {
    const armOffset = (arm / ARMS) * Math.PI * 2;
    const sprite = arm % 3 === 0 ? roseDot : indigoDot;
    const phaseShift = (arm % 2) * (0.5 / DOTS_PER_ARM);

    for (let i = 0; i < DOTS_PER_ARM; i++) {
      // Continuously wrap u from 1 -> 0 so particles flow inward without seams.
      let u = (i / DOTS_PER_ARM + phaseShift - flow) % 1;
      if (u < 0) u += 1;

      const rad = rMin * Math.pow(ratio, u);
      const angle = armOffset + u * SPIRAL_TWIST + t * SPIN_SPEED;
      const px = cx + Math.cos(angle) * rad;
      const py = cy + Math.sin(angle) * rad;

      // Quiet dark core fade-out & gentle outer entrance fade-in.
      const innerFade = smoothstep(0.02, 0.28, u);
      const outerFade = 1 - smoothstep(0.86, 1.0, u);
      const pulse = 0.8 + 0.2 * Math.sin(u * 14 - t * 3.8 + arm * 0.6);
      const alpha = innerFade * outerFade * pulse;
      if (alpha < 0.015) continue;

      const size = (4.5 + Math.pow(u, 1.35) * 20) * (0.85 + 0.15 * pulse);
      ctx.globalAlpha = alpha;
      ctx.drawImage(sprite, px - size * 0.5, py - size * 0.5, size, size);
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
