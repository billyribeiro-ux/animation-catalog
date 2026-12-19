/**
 * Fitting-room drape swap. A column dress hangs in an arched brass mirror; choosing a
 * fabric swatch sends a fold wave down the skirt — every strip lifts, sags past rest and
 * settles — while the colour crossfades along the same wave and the price tag swings on
 * the hem. Everything on the canvas is a pure function of the time since the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const N_STRIPS = 18; // cloth strips across the skirt
const FOLD_DELAY = 0.1; // seconds before the first strip lifts
const FOLD_STAG = 0.028; // seconds between neighbouring strips
const FOLD_DUR = 0.7; // seconds one strip's lift-sag-settle takes
const COL_DELAY = 0.06; // seconds before the colour starts moving
const COL_STAG = 0.011; // seconds of colour stagger between strips
const COL_DUR = 0.3; // seconds one strip's colour change takes
const SWAP_TEXT_AT = 0.5; // seconds, when the card's fabric line and price flip
const LIFT_PX = 92; // hem rise at the fold's peak
const SAG_OVER = 0.28; // how far past rest the hem sinks before settling
const SWAY_AMP = 26; // px of sideways shear at the hem
const SWAY_DECAY = 2.6; // per-second damping of the sway
const SWAY_FREQ = 7.2; // rad/s of the sway
const TAG_SETTLE = 1.3; // seconds until the tag hangs exactly still
const TAG_AMP = 0.6; // peak tag swing, radians
const TAG_FREQ = 9.2; // rad/s of the tag pendulum
const FABRICS = [
  { name: 'Ivory linen', note: 'washed Normandy linen, dry clean', price: 240, base: [238, 229, 206], dark: 26, sag: 12, flare: 200 },
  { name: 'Rust twill', note: 'oiled cotton twill, sewn in Porto', price: 315, base: [169, 78, 38], dark: 36, sag: 20, flare: 194 },
  { name: 'Ink velvet', note: 'silk-back velvet, arrives boxed', price: 395, base: [52, 46, 64], dark: 30, sag: 30, flare: 186 },
];
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const fabricEl = document.querySelector('[data-fabric]');
const priceEl = document.querySelector('[data-price]');
const swatchBtns = [...document.querySelectorAll('.swatch')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let S = 1;
let OX = 0;
let OY = 0;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  S = Math.min(W / 1280, H / 720);
  OX = (W - 1280 * S) / 2;
  OY = (H - 720 * S) / 2;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (u) => {
  const c = clamp01(u);
  return c * c * (3 - 2 * c);
};
const mix = (a, b, t) => a + (b - a) * t;

// Lift envelope: rise to 1, sink to -SAG_OVER (the sag), settle back to 0.
function liftCurve(u) {
  if (u <= 0) return 0;
  if (u < 0.42) return ss(u / 0.42);
  if (u < 0.78) return 1 - (1 + SAG_OVER) * ss((u - 0.42) / 0.36);
  return -SAG_OVER * (1 - ss((u - 0.78) / 0.22));
}

// State: which fabric is settled, which one the cloth is moving to.
let fromF = 0;
let toF = 0;
let clickAt = -1;
let textDone = true;

function choose(index) {
  if (index === toF) return;
  fromF = toF;
  toF = index;
  clickAt = performance.now();
  textDone = false;
  swatchBtns.forEach((btn, i) => btn.classList.toggle('on', i === index));
}
swatchBtns.forEach((btn, i) => btn.addEventListener('click', () => choose(i)));

function glassPath() {
  ctx.beginPath();
  ctx.moveTo(614, 632);
  ctx.lineTo(614, 357);
  ctx.arc(909, 357, 295, Math.PI, 0);
  ctx.lineTo(1204, 632);
  ctx.closePath();
}

function draw(tau) {
  const motion = tau > 0;
  const sway = motion ? SWAY_AMP * Math.exp(-SWAY_DECAY * tau) * Math.cos(SWAY_FREQ * tau) : 0;
  const tagA = motion
    ? TAG_AMP * Math.sin(Math.PI * Math.min(tau / TAG_SETTLE, 1)) * Math.cos(TAG_FREQ * tau)
    : 0;

  // Background runs to the canvas edges in device space.
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#eae1cd';
  ctx.fillRect(0, 0, W, H);
  const floorY = 620 * S + OY;
  ctx.fillStyle = '#9b7b57';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = 'rgba(46, 32, 16, 0.25)';
  ctx.fillRect(0, floorY, W, 3);

  // Design space: 1280 x 720.
  ctx.setTransform(DPR * S, 0, 0, DPR * S, DPR * OX, DPR * OY);

  // Skirting board and floor boards.
  ctx.fillStyle = '#ddd2b8';
  ctx.fillRect(0, 604, 1280, 16);
  ctx.strokeStyle = 'rgba(90, 70, 40, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 648; y < 724; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
    ctx.stroke();
  }

  // --- The arched mirror ------------------------------------------------------------------------
  // Glass
  glassPath();
  const glass = ctx.createLinearGradient(0, 60, 0, 632);
  glass.addColorStop(0, '#ccd4d9');
  glass.addColorStop(1, '#aeb9c1');
  ctx.fillStyle = glass;
  ctx.fill();

  ctx.save();
  glassPath();
  ctx.clip();

  // Hint of the room behind the viewer.
  ctx.fillStyle = 'rgba(120, 130, 138, 0.35)';
  ctx.fillRect(614, 540, 590, 92);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.fillRect(614, 536, 590, 4);

  // Floor shadow under the stand.
  ctx.fillStyle = 'rgba(60, 45, 20, 0.16)';
  ctx.beginPath();
  ctx.ellipse(909, 612, 150, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stand: base and pole.
  ctx.fillStyle = '#3d3325';
  ctx.beginPath();
  ctx.ellipse(909, 604, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.ellipse(909, 602, 44, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3d2c';
  ctx.fillRect(906, 538, 6, 66);

  // Mannequin finial and neck.
  ctx.fillStyle = '#6d5a3a';
  ctx.beginPath();
  ctx.arc(909, 170, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfc2a6';
  ctx.beginPath();
  ctx.roundRect(901, 176, 16, 24, 5);
  ctx.fill();

  // Bodice in the current cloth.
  const fa = FABRICS[fromF];
  const fb = FABRICS[toF];
  const cm = clamp01((tau - COL_DELAY - 8 * COL_STAG) / COL_DUR);
  const body = [
    Math.round(mix(fa.base[0], fb.base[0], cm)),
    Math.round(mix(fa.base[1], fb.base[1], cm)),
    Math.round(mix(fa.base[2], fb.base[2], cm)),
  ];
  ctx.fillStyle = `rgb(${body[0]},${body[1]},${body[2]})`;
  ctx.beginPath();
  ctx.moveTo(909 - 13, 196);
  ctx.bezierCurveTo(909 - 40, 206, 909 - 52, 226, 909 - 54, 258);
  ctx.bezierCurveTo(909 - 55, 286, 909 - 50, 308, 909 - 46, 330);
  ctx.lineTo(909 + 46, 330);
  ctx.bezierCurveTo(909 + 50, 308, 909 + 55, 286, 909 + 54, 258);
  ctx.bezierCurveTo(909 + 52, 226, 909 + 40, 206, 909 + 13, 196);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20, 10, 5, 0.13)';
  ctx.beginPath();
  ctx.ellipse(909 - 48, 262, 8, 62, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(909 + 48, 262, 8, 62, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  ctx.beginPath();
  ctx.ellipse(909, 252, 10, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  // --- The skirt: one strip per fold ------------------------------------------------------------
  const WAIST_HALF = 46;
  const HEM_Y = 535;
  const dt = 1 / (N_STRIPS - 1);
  let pivotX = 909;
  let pivotY = HEM_Y;
  const hemPts = [];

  for (let i = 0; i < N_STRIPS; i++) {
    const tA = i * dt;
    const tB = Math.min(1, (i + 1) * dt);
    const u = clamp01((tau - FOLD_DELAY - i * FOLD_STAG) / FOLD_DUR);
    const lift = liftCurve(u);
    const deep = 1 + 0.85 * Math.sin(Math.PI * u);
    const ripple = 10 * Math.sin(6.283 * tA * 2.2 + u * 6.5) * Math.sin(Math.PI * u);
    const cs = clamp01((tau - COL_DELAY - i * COL_STAG) / COL_DUR);
    const dk = mix(fa.dark, fb.dark, cs);
    const sag = mix(fa.sag, fb.sag, cs);
    const flare = mix(fa.flare, fb.flare, cs);
    const f = 0.5 + 0.5 * Math.cos(tA * Math.PI * 6.5 + u * 2.2);
    const factor = 1 - (dk / 255) * f * deep;
    const b0 = mix(fa.base[0], fb.base[0], cs);
    const b1 = mix(fa.base[1], fb.base[1], cs);
    const b2 = mix(fa.base[2], fb.base[2], cs);
    const cr = Math.round(clamp01(((b0 + dk * 0.35) * factor) / 255) * 255);
    const cg = Math.round(clamp01(((b1 + dk * 0.35) * factor) / 255) * 255);
    const cb = Math.round(clamp01(((b2 + dk * 0.35) * factor) / 255) * 255);

    const hx = (t) => 909 + (t - 0.5) * flare + sway * (0.35 + 0.65 * t);
    const hy = (t) => HEM_Y + Math.sin(Math.PI * t) * sag * 0.5 - lift * LIFT_PX + ripple;
    const jA = ((i * 37) % 5) - 2;
    const jB = (((i + 3) * 29) % 5) - 2;

    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.beginPath();
    ctx.moveTo(909 + (tA - 0.5) * WAIST_HALF * 2, 330);
    ctx.lineTo(909 + (tB - 0.5) * WAIST_HALF * 2, 330);
    ctx.lineTo(hx(tB), hy(tB) + jB);
    ctx.lineTo(hx(tA), hy(tA) + jA);
    ctx.closePath();
    ctx.fill();

    if (i % 3 === 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(909 + (tA - 0.5) * WAIST_HALF * 2, 332);
      ctx.lineTo(hx(tA), hy(tA) + jA);
      ctx.stroke();
    }

    hemPts.push([hx(tA), hy(tA) + jA]);
    if (i === N_STRIPS - 1) {
      hemPts.push([hx(tB), hy(tB) + jB]);
      pivotX = hx(1);
      pivotY = hy(1);
    }
  }

  // Hem edge.
  ctx.strokeStyle = 'rgba(40, 25, 10, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  hemPts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Waistband over the seam.
  ctx.fillStyle = `rgb(${Math.round(body[0] * 0.72)},${Math.round(body[1] * 0.72)},${Math.round(body[2] * 0.72)})`;
  ctx.fillRect(909 - 47, 324, 94, 9);

  // --- Price tag swinging on the hem ------------------------------------------------------------
  const tagL = 48;
  let ex = pivotX + Math.sin(tagA) * tagL;
  let ey = pivotY + Math.cos(tagA) * tagL;
  if (ey > 586) ey = 586;
  ctx.strokeStyle = '#6a5a3d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(tagA);
  ctx.fillStyle = '#f3ecd9';
  ctx.strokeStyle = 'rgba(70, 55, 25, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-42, 0, 84, 50, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a7752';
  ctx.beginPath();
  ctx.arc(0, 8, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a7752';
  ctx.font = '600 10px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.letterSpacing = '3px';
  ctx.fillText('MIRA', 1, 27);
  ctx.letterSpacing = '0px';
  const shownPrice = motion && tau >= SWAP_TEXT_AT ? fb.price : fa.price;
  ctx.fillStyle = '#2e2917';
  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillText(`$${shownPrice}`, 0, 45);
  ctx.restore();

  // Mirror glare: two hard-edged diagonal streaks on the glass surface.
  ctx.save();
  glassPath();
  ctx.clip();
  ctx.translate(690, 70);
  ctx.rotate(-0.42);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.fillRect(0, 0, 46, 350);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fillRect(64, 40, 18, 310);
  ctx.restore();
  ctx.restore();

  // Brass frame.
  ctx.beginPath();
  ctx.moveTo(602, 644);
  ctx.lineTo(602, 357);
  ctx.arc(909, 357, 307, Math.PI, 0);
  ctx.lineTo(1216, 644);
  ctx.closePath();
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#a8834b';
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(90, 66, 20, 0.6)';
  glassPath();
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(60, 44, 16, 0.55)';
  ctx.beginPath();
  ctx.moveTo(602, 644);
  ctx.lineTo(602, 357);
  ctx.arc(909, 357, 307, Math.PI, 0);
  ctx.lineTo(1216, 644);
  ctx.closePath();
  ctx.stroke();
}

layout();

function frame(now) {
  const tau = clickAt < 0 ? -1 : (now - clickAt) / 1000;
  if (!textDone && tau >= SWAP_TEXT_AT) {
    const f = FABRICS[toF];
    fabricEl.textContent = `${f.name} — ${f.note}`;
    priceEl.textContent = `$${f.price}`;
    textDone = true;
  }
  draw(tau);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
