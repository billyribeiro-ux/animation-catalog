/**
 * Bioluminescence wake. A hull crosses dark water on a long sinusoidal path;
 * plankton it passes ignite with a flash and fade exponentially behind it,
 * drawing a glowing wake. Glows are pre-rendered sprites blitted with `lighter`
 * compositing, so the frame loop is only distance checks and drawImage calls.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PLANKTON = 1500;
const IGNITE_RADIUS = 110; // px around the hull that lights plankton
const FADE_TAU = 2.4; // seconds of the exponential fade
const CROSS_PERIOD = 12; // seconds for one left-right-left lap
const HEAD_START = 2.8; // seconds into the lap when the page opens
const HUE_SETS = [
  { mid: 'rgba(125, 242, 224, 0.55)', tail: 'rgba(125, 242, 224, 0)' },
  { mid: 'rgba(96, 190, 255, 0.5)', tail: 'rgba(96, 190, 255, 0)' },
  { mid: 'rgba(170, 255, 205, 0.5)', tail: 'rgba(170, 255, 205, 0)' },
];
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-speed]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;
let unit = 1;
let waterGrad = null;
const plankton = [];

const sprites = HUE_SETS.map((set) => {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  gr.addColorStop(0.2, set.mid);
  gr.addColorStop(1, set.tail);
  g.fillStyle = gr;
  g.fillRect(0, 0, 48, 48);
  return c;
});

function hullAt(t) {
  const u = 0.5 - 0.5 * Math.cos(((t + HEAD_START) * Math.PI * 2) / CROSS_PERIOD);
  const x = -70 + u * (W + 140);
  const y = H * 0.48 + Math.sin(u * Math.PI * 2.2 + 0.6) * H * 0.16 + Math.sin(u * 11) * 5;
  return [x, y];
}

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.4, Math.min(W / 1280, H / 720)));

  waterGrad = ctx.createLinearGradient(0, 0, 0, H);
  waterGrad.addColorStop(0, '#061a29');
  waterGrad.addColorStop(1, '#020910');

  let seed = 37;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  plankton.length = 0;
  for (let i = 0; i < PLANKTON; i++) {
    const roll = rand();
    plankton.push({
      x: rand() * W,
      y: rand() * H,
      r: 0.7 + rand() * 1.1,
      hue: roll < 0.55 ? 0 : roll < 0.8 ? 1 : 2,
      resp: 0.55 + rand() * 0.6,
      peak: 0,
      litAt: -99,
      tw: rand() * 7,
    });
  }
}

let lastKn = '';

function render(now) {
  const t = now / 1000;
  const [bx, by] = hullAt(t);
  const [px2, py2] = hullAt(t - 0.15);
  const head = Math.atan2(by - py2, bx - px2);
  const spd = Math.hypot(bx - px2, by - py2) / 0.15;
  const maxSpd = ((W + 140) * Math.PI) / CROSS_PERIOD * 0.55;

  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';
  const R2 = IGNITE_RADIUS * IGNITE_RADIUS;
  for (const p of plankton) {
    const dx = p.x - bx;
    const dy = p.y - by;
    const d2 = dx * dx + dy * dy;
    if (d2 < R2) {
      const fall = 1 - Math.sqrt(d2) / IGNITE_RADIUS;
      p.peak = Math.min(1.25, Math.max(p.peak, fall * fall * p.resp * 1.45));
      p.litAt = t;
    }
    const age = t - p.litAt;
    if (age < 9) {
      const inten = p.peak * Math.exp(-age / FADE_TAU);
      if (inten > 0.035) {
        const flick = 0.78 + 0.22 * Math.sin(t * 2.6 + p.tw * 5);
        const s = (7 + 13 * Math.min(1, inten)) * p.r * 1.9 * unit;
        ctx.globalAlpha = Math.min(0.9, inten * flick);
        ctx.drawImage(sprites[p.hue], p.x - s / 2, p.y - s / 2, s, s);
      } else if (Math.sin(t * 0.6 + p.tw * 3) > 0.965) {
        ctx.globalAlpha = 0.07;
        const s = 6 * p.r * unit;
        ctx.drawImage(sprites[p.hue], p.x - s / 2, p.y - s / 2, s, s);
      }
    }
  }

  // water displaced by the hull glows faintly
  ctx.globalAlpha = 0.3;
  ctx.drawImage(sprites[0], bx - 70 * unit, by - 70 * unit, 140 * unit, 140 * unit);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const L = 46 * unit;
  const w = 9 * unit;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(head);

  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.1, -w, -L * 0.5, -w * 0.5);
  ctx.lineTo(-L * 0.5, w * 0.5);
  ctx.quadraticCurveTo(L * 0.1, w, L * 0.5, 0);
  ctx.closePath();
  ctx.fillStyle = '#0a1622';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 225, 235, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const pd = Math.sin(t * 2.4) * 0.85 + 0.5;
  ctx.strokeStyle = '#1d3140';
  ctx.lineWidth = 1.6 * unit;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(pd) * 9 * unit, Math.sin(pd) * 17 * unit);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(L * 0.45, w * 0.6);
  ctx.lineTo(-L * 0.75, w * 1.6 + 34 * unit);
  ctx.moveTo(L * 0.45, -w * 0.6);
  ctx.lineTo(-L * 0.75, -w * 1.6 - 34 * unit);
  ctx.strokeStyle = 'rgba(210, 240, 250, 0.15)';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const sx = -L * 0.6 - i * 10 * unit;
    const sy = (((i * 37) % 13) - 6) * unit * 0.6;
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 5 * unit, sy);
  }
  ctx.strokeStyle = `rgba(220, 245, 252, ${(0.14 + 0.12 * Math.sin(t * 9)).toFixed(3)})`;
  ctx.stroke();
  ctx.restore();

  const kn = (2.6 + 2.6 * Math.min(1, spd / maxSpd)).toFixed(1);
  if (kn !== lastKn) {
    lastKn = kn;
    readout.textContent = `${kn} kn`;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}

build();
render(performance.now());
new ResizeObserver(build).observe(hero);
requestAnimationFrame(frame);
