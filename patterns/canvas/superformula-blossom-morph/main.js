/**
 * Superformula blossom morph.
 *
 * The Gielis superformula r(phi) = (|cos(m phi / 4)|^n2 + |sin(m phi / 4)|^n3)^(-1/n1) is
 * sampled around the circle; its parameters glide between a blossom, a star and a gear preset
 * on a slow cycle while the whole form rotates. Radii are normalized between phi = 0 and
 * phi = 2pi so the path stays closed for non-integer parameter mixes, and two echo outlines
 * at other scales and phases give the plate its depth.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESETS = [
  { m: 5, n1: 2.0, n2: 7.0, n3: 7.0 },   // blossom
  { m: 5, n1: 0.3, n2: 0.3, n3: 0.3 },   // star
  { m: 20, n1: 0.5, n2: 0.5, n3: 0.5 },  // gear
];
const NAMES = ['blossom', 'star', 'gear'];
const LEG = 5.4;      // seconds per leg of the parameter sweep
const SPIN = 0.07;    // rad/s — slow rotation of the whole blossom
const SAMPLES = 440;  // points around the curve
const SIZE = 0.3;     // blossom radius as a fraction of the smaller viewport edge
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const radii = new Float32Array(SAMPLES + 1);

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let base = 100;
let fillGrad = null;
let haloGrad = null;

function superR(phi, m, n1, n2, n3) {
  const a = Math.abs(Math.cos((m * phi) / 4));
  const b = Math.abs(Math.sin((m * phi) / 4));
  return Math.pow(Math.pow(a, n2) + Math.pow(b, n3), -1 / n1);
}

function paramsAt(t) {
  const total = LEG * PRESETS.length;
  const u = ((t % total) / total) * PRESETS.length;
  const seg = Math.min(PRESETS.length - 1, Math.floor(u));
  const f0 = u - seg;
  const f = f0 * f0 * (3 - 2 * f0); // smoothstep easing between presets
  const a = PRESETS[seg];
  const b = PRESETS[(seg + 1) % PRESETS.length];
  return {
    m: a.m + (b.m - a.m) * f,
    n1: a.n1 + (b.n1 - a.n1) * f,
    n2: a.n2 + (b.n2 - a.n2) * f,
    n3: a.n3 + (b.n3 - a.n3) * f,
    seg,
  };
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W * 0.62;
  cy = H * 0.52;
  base = Math.min(W, H) * SIZE;
  fillGrad = ctx.createRadialGradient(cx, cy, base * 0.15, cx, cy, base * 1.12);
  fillGrad.addColorStop(0, '#f8e2a0');
  fillGrad.addColorStop(0.42, '#ecb94e');
  fillGrad.addColorStop(0.78, '#a06a1c');
  fillGrad.addColorStop(1, '#5d3a0e');
  haloGrad = ctx.createRadialGradient(cx, cy, base * 0.2, cx, cy, Math.min(W, H) * 0.75);
  haloGrad.addColorStop(0, 'rgba(232, 181, 69, 0.15)');
  haloGrad.addColorStop(1, 'rgba(232, 181, 69, 0)');
}

function render(t) {
  ctx.fillStyle = '#0b120d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, W, H);

  const p = paramsAt(t);

  // Sample the superformula; blend the endpoints so the path always closes.
  const r0 = superR(0, p.m, p.n1, p.n2, p.n3);
  const rN = superR(TAU, p.m, p.n1, p.n2, p.n3);
  for (let i = 0; i <= SAMPLES; i++) {
    const phi = (i / SAMPLES) * TAU;
    const tau = phi / TAU;
    const c = (1 - tau) / r0 + tau / rN;
    radii[i] = superR(phi, p.m, p.n1, p.n2, p.n3) * c;
  }

  // Botanical-plate tick ring.
  const ring = base * 1.52;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const major = i % 6 === 0;
    const len = major ? 12 : 6;
    ctx.moveTo(cx + Math.cos(a) * ring, cy + Math.sin(a) * ring);
    ctx.lineTo(cx + Math.cos(a) * (ring - len), cy + Math.sin(a) * (ring - len));
  }
  ctx.strokeStyle = 'rgba(214, 190, 130, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, ring, 0, TAU);
  ctx.strokeStyle = 'rgba(214, 190, 130, 0.14)';
  ctx.stroke();

  const trace = (scale, rot) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i++) {
      const phi = (i / SAMPLES) * TAU;
      const r = radii[i] * base * scale;
      const x = Math.cos(phi) * r;
      const y = Math.sin(phi) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Outer echo.
  trace(1.22, SPIN * t * 1.16 - 0.15);
  ctx.strokeStyle = 'rgba(240, 205, 130, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Main blossom.
  trace(1, SPIN * t);
  ctx.fillStyle = fillGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 232, 170, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Inner echo.
  trace(0.58, SPIN * t * 0.88 + 0.45);
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.5)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // Center dot.
  ctx.fillStyle = 'rgba(255, 236, 190, 0.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, TAU);
  ctx.fill();

  // Ticking readout of the live parameters.
  const next = NAMES[(p.seg + 1) % NAMES.length];
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(230, 214, 170, 0.75)';
  ctx.fillText(
    'm ' + p.m.toFixed(1) + ' \u00B7 n\u2081 ' + p.n1.toFixed(2) + ' \u00B7 n\u2082 ' + p.n2.toFixed(2) + ' \u00B7 into ' + next,
    W - 44,
    H - 40
  );
  ctx.textAlign = 'left';
}

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
