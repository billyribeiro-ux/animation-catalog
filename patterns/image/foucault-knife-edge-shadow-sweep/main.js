/**
 * Foucault knife-edge test. A pinhole source lights a figured mirror; the returning cone
 * converges to a waist where a razor slides across it. As the blade cuts deeper (k, in mm),
 * zones of the disc go dark in the order of their focal offset — the turned rim first, then
 * the mid zones — leaving a greyscale relief portrait and a wavefront verdict at rest.
 * Every frame is a pure function of the clock, which starts when fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 7.2; // seconds per test pass
const K_OUT = 4.2; // knife position in mm, outside the cone
const K_SET = 0.6; // knife position where the figure is read
const APPROACH_T = [0.3, 0.95]; // blade slides in from its park
const CUT_T = [0.95, 2.6]; // blade cuts the cone, shadow sweeps the disc
const VERDICT_T = [2.85, 3.05]; // wavefront verdict fades in on the dark zone
const WITHDRAW_T = [6.35, 6.95]; // blade backs out, disc re-lights
const FIGS = [
  { name: 'PARABOLOID', pv: '1/5.4 λ P-V', hill: 3.0, edge: -2.6, zone: 0.4, zoneR: 0.55 },
  { name: 'OBLATE SPHEROID', pv: '1/2.8 λ P-V', hill: 2.6, edge: -2.2, zone: 0.7, zoneR: 0.4 },
  { name: 'TURNED EDGE + HILL', pv: '1/8.0 λ P-V', hill: 3.3, edge: -3.0, zone: 0.25, zoneR: 0.66 },
];
const C = { x: 880, y: 462, r: 218 };
const LAMP = { x: 150, y: 462 };
const WAIST = { x: 300, y: 462 };
const MM_PX = 22; // px of blade travel per mm of knife position
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

let W = 2;
let H = 2;
let U = 1;
let OX = 0;
let OY = 0;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.28, Math.min(W / 1280, H / 720));
  OX = (W - 1280 * U) / 2;
  OY = (H - 720 * U) / 2;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smooth = (a, b, x) => {
  const q = clamp01((x - a) / (b - a));
  return q * q * (3 - 2 * q);
};

// Focal offset of a zone as a function of its radius fraction: a parabolic term, a zonal
// ring bump, and a turned-down rim. Zones with a larger offset shadow at a higher k.
const figAt = (rho, f) =>
  f.hill * Math.pow(rho, 1.6) +
  f.zone * Math.exp(-(((rho - f.zoneR) / 0.09) ** 2)) +
  f.edge * smooth(0.86, 0.99, rho);

function knifeK(loopT) {
  if (loopT < CUT_T[0]) {
    return lerp(7.7, K_OUT, inOutCubic(seg(loopT, APPROACH_T[0], APPROACH_T[1])));
  }
  if (loopT < WITHDRAW_T[0]) {
    return lerp(K_OUT, K_SET, inOutCubic(seg(loopT, CUT_T[0], CUT_T[1])));
  }
  return lerp(K_SET, 7.7, inOutCubic(seg(loopT, WITHDRAW_T[0], WITHDRAW_T[1])));
}

function render(t) {
  const loopT = t % LOOP;
  const fig = FIGS[Math.floor(t / LOOP) % FIGS.length];
  const k = knifeK(loopT);
  const bx = WAIST.x + k * MM_PX;

  ctx.fillStyle = '#0f171b';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(OX, OY);
  ctx.scale(U, U);

  // optical axis
  ctx.strokeStyle = 'rgba(227, 233, 236, 0.14)';
  ctx.lineWidth = 1;
  ctx.setLineDash([2, 7]);
  ctx.beginPath();
  ctx.moveTo(110, C.y);
  ctx.lineTo(C.x - C.r - 24, C.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // outgoing and returning cones
  const tp = 200;
  ctx.fillStyle = 'rgba(207, 230, 238, 0.05)';
  ctx.beginPath();
  ctx.moveTo(LAMP.x, LAMP.y);
  ctx.lineTo(C.x, C.y - tp);
  ctx.lineTo(C.x, C.y + tp);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 230, 238, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LAMP.x, LAMP.y);
  ctx.lineTo(C.x, C.y - tp);
  ctx.moveTo(LAMP.x, LAMP.y);
  ctx.lineTo(C.x, C.y + tp);
  ctx.stroke();
  ctx.fillStyle = 'rgba(207, 230, 238, 0.06)';
  ctx.beginPath();
  ctx.moveTo(C.x, C.y - tp);
  ctx.lineTo(WAIST.x, WAIST.y);
  ctx.lineTo(C.x, C.y + tp);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(207, 230, 238, 0.15)';
  ctx.beginPath();
  ctx.moveTo(C.x, C.y - tp);
  ctx.lineTo(WAIST.x, WAIST.y);
  ctx.moveTo(C.x, C.y + tp);
  ctx.lineTo(WAIST.x, WAIST.y);
  ctx.stroke();

  // the mirror under test: concentric zones, lit where the knife sits below their offset
  const N = 110;
  for (let i = 0; i <= N; i++) {
    const rho = Math.max(0.02, 1 - i / N);
    const f = figAt(rho, fig);
    const lit = smooth(f - 0.25, f + 0.25, k);
    const L = Math.round(lit * (150 + 72 * clamp01(f / 3.6)) + (1 - lit) * (30 + 16 * clamp01((f + 3) / 6)));
    ctx.fillStyle = `rgb(${L}, ${L}, ${Math.min(255, L + 5)})`;
    ctx.beginPath();
    ctx.arc(C.x, C.y, Math.max(0.5, rho * C.r), 0, Math.PI * 2);
    ctx.fill();
  }
  // sheen and rim
  const sheen = ctx.createRadialGradient(C.x - 70, C.y - 90, 20, C.x - 70, C.y - 90, 300);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(C.x, C.y, C.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e2b33';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(C.x, C.y, C.r + 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(C.x, C.y, C.r + 19, 0, Math.PI * 2);
  ctx.stroke();

  // pinhole source
  const lampGlow = ctx.createRadialGradient(LAMP.x, LAMP.y, 2, LAMP.x, LAMP.y, 30);
  lampGlow.addColorStop(0, 'rgba(255, 233, 196, 0.7)');
  lampGlow.addColorStop(1, 'rgba(255, 233, 196, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c262b';
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d4d55';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.beginPath();
  ctx.arc(LAMP.x, LAMP.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9d6da';
  ctx.font = `500 11px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('PINHOLE SOURCE', LAMP.x, LAMP.y + 34);

  // waist and razor
  ctx.fillStyle = '#ffe9c4';
  ctx.beginPath();
  ctx.arc(WAIST.x, WAIST.y, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38464d';
  ctx.fillRect(bx - 6, 404, 12, 18);
  const steel = ctx.createLinearGradient(bx - 4, 0, bx + 4, 0);
  steel.addColorStop(0, '#eef2f4');
  steel.addColorStop(1, '#77828a');
  ctx.fillStyle = steel;
  ctx.beginPath();
  ctx.moveTo(bx - 3, 422);
  ctx.lineTo(bx + 3, 422);
  ctx.lineTo(bx + 3, 500);
  ctx.lineTo(bx - 3, 496);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ff6a4d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(bx - 3, 424);
  ctx.lineTo(bx - 3, 496);
  ctx.stroke();
  ctx.fillStyle = '#c9d6da';
  ctx.font = `500 10px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('RAZOR EDGE', bx + 10, 486); // beside the blade's lower half, clear of the lede

  // micrometer scale; the marker and the readout come from the same k
  const tx = 160;
  const tw = 280;
  const ty = 585;
  ctx.strokeStyle = 'rgba(227, 233, 236, 0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tx, ty);
  ctx.lineTo(tx + tw, ty);
  ctx.stroke();
  ctx.font = `500 10px ${MONO}`;
  ctx.textAlign = 'center';
  for (let mm = -2; mm <= 8; mm++) {
    const x = tx + ((mm + 2) / 10) * tw;
    ctx.strokeStyle = mm === 0 ? 'rgba(227, 233, 236, 0.5)' : 'rgba(227, 233, 236, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, ty - 5);
    ctx.lineTo(x, ty + 5);
    ctx.stroke();
    if (mm === -2 || mm === 0 || mm === 8) {
      ctx.fillStyle = '#8b9aa3';
      ctx.fillText(mm === 0 ? '0' : mm > 0 ? `+${mm}` : `−${-mm}`, x, ty + 20);
    }
  }
  const mx = tx + (clamp01((k + 2) / 10)) * tw;
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.moveTo(mx, ty - 4);
  ctx.lineTo(mx + 5, ty - 13);
  ctx.lineTo(mx - 5, ty - 13);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9d6da';
  ctx.textAlign = 'left';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillText('KNIFE POSITION (MM)', tx, ty + 44);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb454';
  ctx.font = `600 13px ${MONO}`;
  ctx.fillText(`${k >= 0 ? '+' : '−'}${Math.abs(k).toFixed(2)}`, tx + tw, ty + 44);

  // bench status
  ctx.textAlign = 'center';
  ctx.font = `500 12px ${MONO}`;
  const settled = loopT >= VERDICT_T[1] && loopT < WITHDRAW_T[0];
  const status = loopT >= WITHDRAW_T[0] ? 'WITHDRAWING' : settled ? 'SETTLED · READING FIGURE' : loopT >= CUT_T[0] ? 'CUTTING THE CONE' : 'APPROACHING';
  ctx.fillStyle = settled ? '#7ee2a8' : '#c9d6da';
  ctx.fillText(status, tx + tw / 2, 668);

  // mirror label with a leader onto the rim
  ctx.strokeStyle = 'rgba(227, 233, 236, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(700, 646);
  ctx.lineTo(718, 606);
  ctx.stroke();
  ctx.fillStyle = '#c9d6da';
  ctx.font = `500 11px ${MONO}`;
  ctx.fillText('MIRROR UNDER TEST', 648, 662);

  // verdict, written on the shadow zone it names
  const va = seg(loopT, VERDICT_T[0], VERDICT_T[1]) * (1 - seg(loopT, WITHDRAW_T[0], WITHDRAW_T[0] + 0.2));
  if (va > 0.01) {
    ctx.globalAlpha = va;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f2e6c9';
    ctx.font = `600 16px ${MONO}`;
    ctx.fillText(`FIGURE ${fig.pv}`, C.x, 326);
    ctx.fillStyle = '#9fd3e3';
    ctx.font = `500 11px ${MONO}`;
    ctx.fillText(`${fig.name} · KNIFE SETTLED`, C.x, 348);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

layout();
window.addEventListener('resize', layout);

let t0 = null;
function frame(now) {
  render(t0 === null ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

Promise.race([
  Promise.all([
    document.fonts.load('600 20px "Mona Sans Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load('400 16px "Inter Var"'),
  ]).then(() => document.fonts.ready),
  new Promise((resolve) => setTimeout(resolve, 1600)),
]).then(() => {
  t0 = performance.now();
});
