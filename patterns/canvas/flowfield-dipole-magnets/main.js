/**
 * Dipole filings. A jittered grid of iron filings sits on the bench and swings toward
 * the local angle of a magnetic field made of one positive and one negative pole. The
 * poles slow-dance around the centre of the stage, so the classic dipole pattern keeps
 * re-forming: filings near a pole turn long, bright and warm; distant ones stay dim
 * and cool. Each frame is redrawn from scratch, so the page holds no trail state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 60; // filing grid columns
const ROWS = 34; // filing grid rows
const ORBIT_R = 0.21; // pole orbit radius, share of min(width, height)
const ORBIT_SPEED = 0.34; // rad/s of the pole dance
const BREATH = 0.09; // how much the orbit radius breathes, share of itself
const REALIGN = 5.5; // 1/s — how fast a filing swings toward the field
const FILE_LEN = 20; // longest a filing gets, px
const SOFT = 72; // px of field softening around a pole
const POLE_R = 12; // pole core radius, px
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const gapOut = document.querySelector('[data-gap]');
const poleN = document.querySelector('[data-pole-n]');
const poleS = document.querySelector('[data-pole-s]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = COLS * ROWS;
const FX = new Float32Array(COUNT);
const FY = new Float32Array(COUNT);
const FA = new Float32Array(COUNT);
const FL = new Float32Array(COUNT); // length share 0..1
const FB = new Uint8Array(COUNT); // brightness bucket

let W = 1, H = 1;
let poleNX = 0, poleNY = 0, poleSX = 0, poleSY = 0;

const SOFT2 = SOFT * SOFT;
const M_BRIGHT = 1 / ((SOFT * 1.5) * (SOFT * 1.5));
const M_MID = 1 / ((SOFT * 3.2) * (SOFT * 3.2));

const BUCKETS = [
  { c: 'rgba(150, 166, 190, 0.3)', w: 1.1 },
  { c: 'rgba(198, 214, 234, 0.55)', w: 1.45 },
  { c: 'rgba(255, 216, 166, 0.95)', w: 1.9 },
];

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(48, 48, 2, 48, 48, 48);
  rg.addColorStop(0, `rgba(${rgb}, 0.85)`);
  rg.addColorStop(0.3, `rgba(${rgb}, 0.32)`);
  rg.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, 96, 96);
  return c;
}
const glowN = makeGlow('255, 148, 64');
const glowS = makeGlow('86, 196, 255');

function placePoles(t) {
  const orbit = ORBIT_R * (1 + BREATH * Math.sin(t * 0.23)) * Math.min(W, H);
  poleNX = W / 2 + Math.cos(t * ORBIT_SPEED) * orbit;
  poleNY = H / 2 + Math.sin(t * ORBIT_SPEED * 0.86) * orbit * 0.72;
  poleSX = W / 2 - Math.cos(t * ORBIT_SPEED) * orbit;
  poleSY = H / 2 - Math.sin(t * ORBIT_SPEED * 0.86) * orbit * 0.72;
}

// Sum of a source at N and a sink at S: away from the positive pole, into the negative.
const field = { x: 0, y: 0, m: 0 };
function fieldAt(x, y) {
  const dxn = x - poleNX, dyn = y - poleNY;
  const dxs = x - poleSX, dys = y - poleSY;
  const kn = 1 / (dxn * dxn + dyn * dyn + SOFT2);
  const ks = 1 / (dxs * dxs + dys * dys + SOFT2);
  field.x = dxn * kn - dxs * ks;
  field.y = dyn * kn - dys * ks;
  field.m = kn + ks;
}

function grid() {
  let seed = 99;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let i = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++, i++) {
      FX[i] = (c + 0.5 + (rnd() - 0.5) * 0.4) * (W / COLS);
      FY[i] = (r + 0.5 + (rnd() - 0.5) * 0.4) * (H / ROWS);
      fieldAt(FX[i], FY[i]);
      FA[i] = Math.atan2(field.y, field.x);
      FB[i] = field.m > M_BRIGHT ? 2 : field.m > M_MID ? 1 : 0;
      FL[i] = Math.min(1, field.m / M_BRIGHT);
    }
  }
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  placePoles(0);
  grid();
}

function step(dt) {
  const k = 1 - Math.exp(-REALIGN * dt);
  for (let i = 0; i < COUNT; i++) {
    fieldAt(FX[i], FY[i]);
    const target = Math.atan2(field.y, field.x);
    let da = target - FA[i];
    da = ((da + Math.PI * 3) % TAU) - Math.PI;
    FA[i] += da * k;
    FB[i] = field.m > M_BRIGHT ? 2 : field.m > M_MID ? 1 : 0;
    FL[i] = Math.min(1, field.m / M_BRIGHT);
  }
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  const sn = 150 + 12 * Math.sin(t * 2.2);
  const ss = 150 + 12 * Math.sin(t * 2.2 + 2.4);
  ctx.drawImage(glowN, poleNX - sn / 2, poleNY - sn / 2, sn, sn);
  ctx.drawImage(glowS, poleSX - ss / 2, poleSY - ss / 2, ss, ss);
  ctx.globalCompositeOperation = 'source-over';
  for (let b = 0; b < 3; b++) {
    const style = BUCKETS[b];
    ctx.beginPath();
    for (let i = 0; i < COUNT; i++) {
      if (FB[i] !== b) continue;
      const half = (FILE_LEN * (0.5 + 0.5 * FL[i])) / 2;
      const dx = Math.cos(FA[i]) * half;
      const dy = Math.sin(FA[i]) * half;
      ctx.moveTo(FX[i] - dx, FY[i] - dy);
      ctx.lineTo(FX[i] + dx, FY[i] + dy);
    }
    ctx.strokeStyle = style.c;
    ctx.lineWidth = style.w;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(poleNX, poleNY, POLE_R, 0, TAU);
  ctx.fillStyle = '#ff9a45';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(poleNX, poleNY, POLE_R * 0.45, 0, TAU);
  ctx.fillStyle = '#fff3df';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(poleSX, poleSY, POLE_R, 0, TAU);
  ctx.fillStyle = '#4fc2ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(poleSX, poleSY, POLE_R * 0.45, 0, TAU);
  ctx.fillStyle = '#eaf9ff';
  ctx.fill();
  poleN.style.transform = `translate(${poleNX}px, ${poleNY}px) translate(-50%, ${POLE_R + 10}px)`;
  poleS.style.transform = `translate(${poleSX}px, ${poleSY}px) translate(-50%, ${POLE_R + 10}px)`;
  gapOut.textContent = String(Math.round(Math.hypot(poleNX - poleSX, poleNY - poleSY)));
}

let last = -1;
let elapsed = 0;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.1, t - last);
  last = t;
  elapsed += dt;
  placePoles(elapsed);
  step(dt);
  draw(elapsed);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
