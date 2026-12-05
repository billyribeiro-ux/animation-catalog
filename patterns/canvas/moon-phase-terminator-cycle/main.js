/**
 * Moon phase cycle on one clock. The cratered disc is baked into two offscreen textures
 * (sunlit and earthshine); each frame the illuminated region is traced as a path built from
 * the limb arc plus a terminator half-ellipse whose semi-axis follows the phase angle, so
 * the lit shape runs crescent to gibbous and mirrors for the waning half. Stars twinkle and
 * thin cloud wisps drift across the disc.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 24;        // seconds for a full new-to-new cycle
const WARMUP = 3.8;     // seconds into the cycle when the page opens
const MOON_R = 0.27;    // moon radius, share of the viewport min side
const CRATER_COUNT = 30;
const STAR_COUNT = 150;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 91731;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.4)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
function makeWisp() {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 64;
  const g = c.getContext('2d');
  const h = g.createLinearGradient(0, 0, 240, 0);
  h.addColorStop(0, 'rgba(206,218,234,0)');
  h.addColorStop(0.5, 'rgba(206,218,234,0.9)');
  h.addColorStop(1, 'rgba(206,218,234,0)');
  g.fillStyle = h;
  g.fillRect(0, 0, 240, 64);
  const v = g.createLinearGradient(0, 0, 0, 64);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, 240, 64);
  return c;
}
const GLOW_MOON = makeGlow('150,178,222');
const WISP = makeWisp();

const MARIA = [
  { x: -0.28, y: -0.18, r: 0.34, a: 0.16 }, { x: 0.1, y: -0.32, r: 0.22, a: 0.13 },
  { x: 0.3, y: 0.05, r: 0.26, a: 0.15 }, { x: -0.05, y: 0.28, r: 0.3, a: 0.12 },
  { x: -0.45, y: 0.22, r: 0.18, a: 0.12 }, { x: 0.18, y: 0.42, r: 0.15, a: 0.1 },
];
const CRATERS = [];
for (let i = 0; i < CRATER_COUNT; i++) {
  const a = rnd() * TAU;
  const d = Math.sqrt(rnd()) * 0.86;
  CRATERS.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 0.02 + 0.07 * rnd() * rnd(), a: 0.1 + 0.16 * rnd() });
}
const STAR_FIELD = [];
for (let i = 0; i < STAR_COUNT; i++) {
  STAR_FIELD.push({ x: rnd(), y: rnd(), s: 0.8 + 1.5 * rnd(), ph: rnd() * TAU, sp: 0.5 + 1.7 * rnd(), b: 0.3 + 0.7 * rnd() });
}
const PALETTE_LIT = { hi: '#f2ead9', mid: '#d9d0bd', low: '#a49b88', maria: 'rgba(96,92,80,', crater: '#8a8272', rim: '#efe7d4', limb: 'rgba(58,52,44,0.45)' };
const PALETTE_DARK = { hi: '#31415c', mid: '#283650', low: '#1d2940', maria: 'rgba(16,24,40,', crater: '#1a2438', rim: '#3d4f6e', limb: 'rgba(4,8,16,0.6)' };
const PHASE_NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];

let width = 1;
let height = 1;
let R = 10;
const moon = { x: 0, y: 0 };
let brightTex = null;
let darkTex = null;
let skyGrad = null;

function buildMoon(p) {
  const S = Math.max(8, Math.round(R * 2));
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  const rr = S / 2;
  let grad = g.createRadialGradient(cx - rr * 0.3, cx - rr * 0.25, rr * 0.1, cx, cx, rr);
  grad.addColorStop(0, p.hi);
  grad.addColorStop(0.7, p.mid);
  grad.addColorStop(1, p.low);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cx, rr, 0, TAU);
  g.fill();
  for (let i = 0; i < MARIA.length; i++) {
    const m = MARIA[i];
    const mg = g.createRadialGradient(cx + m.x * rr, cx + m.y * rr, 0, cx + m.x * rr, cx + m.y * rr, m.r * rr);
    mg.addColorStop(0, p.maria + m.a + ')');
    mg.addColorStop(1, p.maria + '0)');
    g.fillStyle = mg;
    g.beginPath();
    g.arc(cx + m.x * rr, cx + m.y * rr, m.r * rr, 0, TAU);
    g.fill();
  }
  for (let i = 0; i < CRATERS.length; i++) {
    const k = CRATERS[i];
    const x = cx + k.x * rr;
    const y = cx + k.y * rr;
    const cr = k.r * rr;
    g.globalAlpha = k.a;
    g.fillStyle = p.crater;
    g.beginPath();
    g.arc(x, y, cr, 0, TAU);
    g.fill();
    g.globalAlpha = k.a * 0.7;
    g.fillStyle = p.rim;
    g.beginPath();
    g.arc(x - cr * 0.18, y - cr * 0.18, cr * 0.62, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  grad = g.createRadialGradient(cx, cx, rr * 0.55, cx, cx, rr);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, p.limb);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cx, rr, 0, TAU);
  g.fill();
  return c;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const m = Math.min(width, height);
  R = m * MOON_R;
  moon.x = width * 0.66;
  moon.y = height * 0.47;
  brightTex = buildMoon(PALETTE_LIT);
  darkTex = buildMoon(PALETTE_DARK);
  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#04070f');
  skyGrad.addColorStop(0.65, '#0a1220');
  skyGrad.addColorStop(1, '#12203a');
}

// Lit region: limb arc on the lit side plus a terminator half-ellipse; k = cos(phase) is
// positive for a crescent (terminator on the lit side), negative for gibbous.
function traceLit(k, dir) {
  ctx.save();
  ctx.translate(moon.x, moon.y);
  ctx.scale(dir, 1);
  ctx.beginPath();
  ctx.arc(0, 0, R, -Math.PI / 2, Math.PI / 2, false);
  ctx.ellipse(0, 0, Math.max(0.001, Math.abs(k) * R), R, 0, Math.PI / 2, -Math.PI / 2, k > 0);
  ctx.closePath();
}

function draw(nowMs) {
  const wall = nowMs / 1000;
  const theta = (((wall + WARMUP) % LOOP) / LOOP) * TAU;
  const k = Math.cos(theta);
  const dir = theta <= Math.PI ? 1 : -1;

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#c8d4e8';
  for (let i = 0; i < STAR_FIELD.length; i++) {
    const st = STAR_FIELD[i];
    const tw = Math.sin(wall * st.sp + st.ph);
    ctx.globalAlpha = st.b * (0.3 + 0.7 * tw * tw);
    ctx.fillRect(st.x * width, st.y * height, st.s, st.s);
  }

  ctx.globalAlpha = 0.09 + 0.03 * Math.sin(wall * 0.5);
  ctx.drawImage(GLOW_MOON, moon.x - R * 2.4, moon.y - R * 2.4, R * 4.8, R * 4.8);
  ctx.globalAlpha = 0.55;
  ctx.drawImage(darkTex, moon.x - R, moon.y - R, R * 2, R * 2);

  ctx.save();
  traceLit(k, dir);
  ctx.clip();
  ctx.globalAlpha = 1;
  ctx.drawImage(brightTex, -R, -R, R * 2, R * 2);
  ctx.restore();

  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = '#dfe8f4';
  ctx.lineWidth = Math.max(1, R * 0.012);
  ctx.beginPath();
  ctx.arc(moon.x, moon.y, R - 0.6, 0, TAU);
  ctx.stroke();

  for (let i = 0; i < 2; i++) {
    const wx = ((wall * 9 + i * 620) % (width + 420)) - 210;
    const wy = moon.y + (i === 0 ? -R * 0.45 : R * 0.35);
    ctx.globalAlpha = 0.1;
    ctx.drawImage(WISP, wx, wy - 32, 360, 64);
  }
  ctx.globalAlpha = 1;

  const idx = Math.floor((theta + Math.PI / 8) / (Math.PI / 4)) % 8;
  const illum = (1 - Math.cos(theta)) / 2;
  phaseEl.textContent = PHASE_NAMES[idx];
  readoutEl.textContent = Math.round(illum * 100) + '% lit';
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
