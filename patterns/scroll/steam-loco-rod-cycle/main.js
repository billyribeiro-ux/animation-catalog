/**
 * Steam locomotive in side elevation, scrubbed by scroll.
 *
 * Scroll turns the drivers through TURNS revolutions. Crank, main rod, crosshead, coupling
 * rods and the rocker valve gear are all solved from the one crank angle, so the motion
 * stays in true phase at every stop. The exhaust fires a beat every quarter turn and the
 * ballast smears into streaks as the line speed builds.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TURNS = 1.5;        // driver revolutions across the full scroll
const MAX_SPEED_MPH = 62; // line speed shown at the last stop
const SLEEPER_GAP = 96;   // px between sleepers at 720p
const STREAK_MAX = 240;   // longest ballast streak at full speed
const SMOKE_MAX = 7;      // puffs kept in the exhaust trail
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const BEAT = TAU / 4; // one exhaust beat per quarter turn
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const out = {
  revs: document.querySelector('[data-revs]'),
  crank: document.querySelector('[data-crank]'),
  speed: document.querySelector('[data-speed]'),
  pose: document.querySelector('[data-pose]'),
  run: document.querySelector('[data-run]'),
  fill: document.querySelector('[data-fill]'),
};

let W = 2;
let H = 2;
let u = 1;
let progress = 0;
let pebbles = [];
let streaks = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function layout() {
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(W / 1280, H / 720);
  const rnd = seeded(20);
  pebbles = [];
  for (let i = 0; i < 220; i++) {
    pebbles.push({ x: rnd(), y: 0.868 + rnd() * 0.126, r: 1.4 + rnd() * 3.2, c: rnd() });
  }
  streaks = [];
  for (let i = 0; i < 15; i++) {
    streaks.push({ y: 0.88 + rnd() * 0.1, x: rnd(), len: 0.5 + rnd() * 0.9, light: rnd() > 0.62 });
  }
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function rod(x1, y1, x2, y2, w, color, edge) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge;
  ctx.lineWidth = w + 3 * u;
  line(x1, y1, x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  line(x1, y1, x2, y2);
}

function boss(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#b98a3e';
  ctx.fill();
  ctx.strokeStyle = '#4a3413';
  ctx.lineWidth = 2 * u;
  ctx.stroke();
}

function drawWheel(x, y, r, ang, spokes) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#1b1d21';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, 0, TAU);
  ctx.fillStyle = '#232629';
  ctx.fill();
  const cw = ang + Math.PI; // counterweight rides opposite the crank
  ctx.beginPath();
  ctx.arc(x, y, r * 0.88, cw - 0.62, cw + 0.62);
  ctx.arc(x, y, r * 0.44, cw + 0.62, cw - 0.62, true);
  ctx.closePath();
  ctx.fillStyle = '#6d2921';
  ctx.fill();
  ctx.strokeStyle = '#7e3129';
  ctx.lineWidth = Math.max(2.5, r * 0.085);
  for (let i = 0; i < spokes; i++) {
    const a = ang + (i * TAU) / spokes;
    line(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16, x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85);
  }
  ctx.beginPath();
  ctx.arc(x, y, r * 0.87, 0, TAU);
  ctx.strokeStyle = '#5a2620';
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.17, 0, TAU);
  ctx.fillStyle = '#3a3d43';
  ctx.fill();
}

function ridge(baseY, amp, ph) {
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W + 40; x += 40) {
    ctx.lineTo(x, baseY + Math.sin(x * 0.004 + ph) * amp * H + Math.sin(x * 0.0016 + ph * 2.3) * amp * H * 0.7);
  }
  ctx.lineTo(W, H * 0.62);
  ctx.lineTo(0, H * 0.62);
  ctx.closePath();
  ctx.fill();
}

function drawPebbles(travel, blur) {
  const span = W + 240 * u;
  for (let pass = 0; pass < 2; pass++) {
    const off = (travel + pass * blur * 70 * u) % span;
    const alpha = pass === 0 ? 1 : 0.28 * blur;
    if (alpha < 0.02) continue;
    ctx.globalAlpha = alpha;
    for (const pb of pebbles) {
      const x = (((pb.x * span - off) % span) + span) % span - 120 * u;
      ctx.beginPath();
      ctx.arc(x, pb.y * H, pb.r * u, 0, TAU);
      ctx.fillStyle = pb.c > 0.66 ? '#d8d1bf' : pb.c > 0.33 ? '#b0a792' : '#8f8774';
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawSleepers(travel, blur, railY) {
  const gap = SLEEPER_GAP * u;
  const w = 30 * u;
  const h = 15 * u;
  const off = travel % gap;
  const smear = blur * STREAK_MAX * 0.35 * u;
  ctx.fillStyle = '#5a4634';
  for (let x = -off; x < W + gap; x += gap) {
    for (let k = 2; k >= 0; k--) {
      const alpha = k === 0 ? 1 : (k === 1 ? 0.35 : 0.2) * blur;
      if (alpha < 0.02) continue;
      ctx.globalAlpha = alpha;
      ctx.fillRect(x + k * smear * 0.5, railY + 7 * u, w, h);
    }
  }
  ctx.globalAlpha = 1;
}

function drawStreaks(blur) {
  if (blur < 0.03) return;
  for (const s of streaks) {
    const len = blur * STREAK_MAX * u * s.len;
    ctx.globalAlpha = 0.45 * blur;
    ctx.fillStyle = s.light ? '#f2ecdc' : '#6e675a';
    ctx.fillRect(s.x * W - len * 0.5, s.y * H, len, 3 * u);
  }
  ctx.globalAlpha = 1;
}

function drawEngine(th, g) {
  const { railY, R, axleY, Rcr, barY, Lmain, dx1, ax2, dx3 } = g;
  const cos = Math.cos(th);
  const sin = Math.sin(th);

  // wheels
  drawWheel(W * 0.2, railY - 31 * u, 31 * u, th * (78 / 31), 8);
  drawWheel(dx1, axleY, R, th, 10);
  drawWheel(ax2, axleY, R, th, 10);
  drawWheel(dx3, axleY, R, th, 10);

  const bcY = axleY - 1.22 * R;
  const Rb = 0.62 * R;
  const rbY = axleY - 0.1 * R;

  // running board
  ctx.fillStyle = '#383b41';
  ctx.fillRect(W * 0.235, rbY, W * 0.5, 7 * u);

  // boiler
  ctx.fillStyle = '#31343a';
  ctx.beginPath();
  ctx.roundRect(W * 0.24, bcY - Rb, W * 0.48, Rb * 2, Rb);
  ctx.fill();
  ctx.strokeStyle = 'rgba(12,13,16,0.5)';
  ctx.lineWidth = 2 * u;
  for (let i = 1; i < 7; i++) {
    const x = W * 0.24 + (i * W * 0.48) / 7;
    line(x, bcY - Rb + 2 * u, x, bcY + Rb - 2 * u);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 3 * u;
  line(W * 0.245, bcY - Rb * 0.45, W * 0.715, bcY - Rb * 0.45);

  // smokebox + chimney
  ctx.fillStyle = '#24262b';
  ctx.beginPath();
  ctx.roundRect(W * 0.615, bcY - Rb - 4 * u, W * 0.11, Rb * 2 + 8 * u, 10 * u);
  ctx.fill();
  ctx.fillStyle = '#1e2024';
  ctx.fillRect(W * 0.7 - 8 * u, bcY - Rb - 52 * u, 16 * u, 52 * u);
  ctx.beginPath();
  ctx.roundRect(W * 0.7 - 15 * u, bcY - Rb - 62 * u, 30 * u, 12 * u, 4 * u);
  ctx.fill();

  // brass dome
  ctx.fillStyle = '#b98f4a';
  ctx.beginPath();
  ctx.ellipse(W * 0.5, bcY - Rb + 2 * u, 22 * u, 26 * u, 0, Math.PI, TAU);
  ctx.fill();

  // side tank + stripe + lettering
  ctx.fillStyle = '#2e3137';
  ctx.fillRect(W * 0.24, bcY + Rb * 0.55, W * 0.375, rbY - bcY - Rb * 0.55 + 2 * u);
  ctx.fillStyle = '#7d2d24';
  ctx.fillRect(W * 0.24, rbY - 14 * u, W * 0.375, 3 * u);
  // cab
  ctx.fillStyle = '#2e3136';
  ctx.beginPath();
  ctx.roundRect(W * 0.095, bcY - Rb - 64 * u, W * 0.19, rbY - bcY + Rb + 66 * u, 6 * u);
  ctx.fill();
  ctx.fillStyle = '#24262b';
  ctx.beginPath();
  ctx.roundRect(W * 0.088, bcY - Rb - 78 * u, W * 0.204, 16 * u, 5 * u);
  ctx.fill();
  ctx.fillStyle = '#d8dee3';
  ctx.beginPath();
  ctx.roundRect(W * 0.125, bcY - Rb - 44 * u, 52 * u, 44 * u, 6 * u);
  ctx.roundRect(W * 0.205, bcY - Rb - 44 * u, 52 * u, 44 * u, 6 * u);
  ctx.fill();
  ctx.strokeStyle = '#1a1c20';
  ctx.lineWidth = 3 * u;
  ctx.stroke();

  // nameplate, centred on the cab side below the windows, clear of rods and pins
  ctx.fillStyle = 'rgba(236,228,210,0.85)';
  ctx.font = `700 ${Math.round(10 * u)}px "Inter Var", Arial, sans-serif`;
  ctx.letterSpacing = `${Math.round(3 * u)}px`;
  ctx.textAlign = 'center';
  ctx.fillText('ATLAS · RANGE RLY', W * 0.19, bcY - Rb + 72 * u);
  ctx.textAlign = 'start';
  ctx.letterSpacing = '0px';

  // buffer beam + buffers
  ctx.fillStyle = '#7d2d24';
  ctx.fillRect(W * 0.725, bcY - 14 * u, 10 * u, railY - 18 * u - (bcY - 14 * u));
  for (const by of [bcY - 6 * u, bcY + 52 * u]) {
    ctx.fillStyle = '#6a6d72';
    ctx.fillRect(W * 0.735, by - 4 * u, 24 * u, 9 * u);
    ctx.fillStyle = '#8f9297';
    ctx.beginPath();
    ctx.roundRect(W * 0.759, by - 10 * u, 12 * u, 21 * u, 3 * u);
    ctx.fill();
  }

  // cylinder + valve chest
  const cyl0 = W * 0.615;
  const cyl1 = W * 0.685;
  ctx.fillStyle = '#2c2f34';
  ctx.beginPath();
  ctx.roundRect(cyl0, barY - 26 * u, cyl1 - cyl0, railY - 12 * u - (barY - 26 * u), 8 * u);
  ctx.fill();
  ctx.fillStyle = '#34383e';
  ctx.fillRect(cyl0 + 4 * u, barY - 26 * u, (cyl1 - cyl0) * 0.55, 62 * u);

  // crank pin + crosshead (slider-crank, exact)
  const pinX = ax2 + Rcr * cos;
  const pinY = axleY + Rcr * sin;
  const dy = barY - pinY;
  const xch = pinX + Math.sqrt(Math.max(Lmain * Lmain - dy * dy, 1));

  // slide bars
  ctx.strokeStyle = '#55585e';
  ctx.lineWidth = 5 * u;
  line(xch - 26 * u, barY - 8 * u, cyl0 + 4 * u, barY - 8 * u);
  line(xch - 26 * u, barY + 8 * u, cyl0 + 4 * u, barY + 8 * u);

  // piston rod + crosshead
  rod(xch, barY, cyl0 + 4 * u, barY, 7 * u, '#b9bcc2', '#3a3d43');
  ctx.fillStyle = '#4a4e55';
  ctx.beginPath();
  ctx.roundRect(xch - 15 * u, barY - 11 * u, 30 * u, 22 * u, 4 * u);
  ctx.fill();
  ctx.strokeStyle = '#23252a';
  ctx.lineWidth = 2 * u;
  ctx.stroke();

  // eccentric: leads the crank by a right angle plus lead
  const the = th + Math.PI / 2 + 0.18;
  const Re = 0.3 * R;
  const ex = ax2 + Re * Math.cos(the);
  const ey = axleY + Re * Math.sin(the);
  ctx.fillStyle = '#2c2f34';
  ctx.beginPath();
  ctx.arc(ax2, axleY, 0.36 * R, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#55585e';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.arc(ax2, axleY, Re + 6 * u, 0, TAU);
  ctx.stroke();
  boss(ex, ey, 7 * u);

  // rocker end solved on two circles so the eccentric rod keeps its length
  const pk = { x: ax2 + 0.9 * R, y: axleY - 0.72 * R };
  const ROCKER = 0.95 * R;
  const LECC = 1.42 * R;
  const vx0 = ex - pk.x;
  const vy0 = ey - pk.y;
  const d = Math.max(Math.hypot(vx0, vy0), 1);
  const aC = (ROCKER * ROCKER - LECC * LECC + d * d) / (2 * d);
  const hC = Math.sqrt(Math.max(ROCKER * ROCKER - aC * aC, 0));
  const ux0 = vx0 / d;
  const uy0 = vy0 / d;
  const mx0 = pk.x + aC * ux0;
  const my0 = pk.y + aC * uy0;
  const r1x = mx0 - hC * uy0;
  const r1y = my0 + hC * ux0;
  const r2x = mx0 + hC * uy0;
  const r2y = my0 - hC * ux0;
  const rl = r1x > r2x ? { x: r1x, y: r1y } : { x: r2x, y: r2y };
  const gv = { x: rl.x + 0.99 * ROCKER, y: rl.y - 0.099 * ROCKER };

  ctx.strokeStyle = '#3a3d43';
  ctx.lineWidth = 5 * u;
  line(pk.x, rbY, pk.x, pk.y);
  rod(ex, ey, rl.x, rl.y, 8 * u, '#c9ccd2', '#3a3d43');
  rod(pk.x, pk.y, rl.x, rl.y, 9 * u, '#8f9297', '#3a3d43');
  ctx.beginPath();
  ctx.arc(pk.x, pk.y, 6 * u, 0, TAU);
  ctx.fillStyle = '#3a3d43';
  ctx.fill();
  ctx.strokeStyle = '#55585e';
  ctx.lineWidth = 5 * u;
  line(rl.x - 14 * u, rl.y + 1.4 * u, gv.x + 6 * u, gv.y - 0.6 * u);
  rod(rl.x, rl.y, gv.x, gv.y, 7 * u, '#b9bcc2', '#3a3d43');
  ctx.fillStyle = '#4a4e55';
  ctx.beginPath();
  ctx.roundRect(gv.x - 10 * u, gv.y - 8 * u, 20 * u, 16 * u, 3 * u);
  ctx.fill();

  // coupling rod through the three pins, then the main rod on top
  const s1x = dx1 + Rcr * cos;
  const s1y = axleY + Rcr * sin;
  const s3x = dx3 + Rcr * cos;
  const s3y = axleY + Rcr * sin;
  rod(s1x, s1y, s3x, s3y, 9 * u, '#c9ccd2', '#3a3d43');
  rod(pinX, pinY, xch, barY, 10 * u, '#c9ccd2', '#3a3d43');
  boss(s1x, s1y, 9 * u);
  boss(s3x, s3y, 9 * u);
  boss(pinX, pinY, 13 * u);
  boss(xch, barY, 8 * u);
}

function drawSmoke(th, t, blur, axleY, R) {
  const mouthX = W * 0.7;
  const mouthY = axleY - 1.22 * R - 62 * u;
  const fired = Math.floor(th / BEAT);
  const first = Math.max(0, fired - SMOKE_MAX + 1);
  for (let i = fired; i >= first; i--) {
    const age = (th - i * BEAT) * 78 * u;
    const drift = Math.min(age * 0.42, 165 * u);
    const rise = Math.min(age * 0.3, H * 0.235);
    const px = mouthX - drift + Math.sin(t * 1.3 + i * 2.13) * 5 * u * Math.min(age / 130, 1);
    const py = mouthY - 12 * u - rise + Math.cos(t * 1.1 + i * 1.7) * 4 * u;
    const rr = (14 + age * 0.16) * u;
    const al = clamp01(1.15 - age / (560 * u)) * 0.9;
    const rx = rr * (1 + 1.7 * blur);
    ctx.globalAlpha = al * 0.55;
    ctx.fillStyle = '#c4bdac';
    ctx.beginPath();
    ctx.ellipse(px, py + rr * 0.3, rx * 0.9, rr * 0.75, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = al;
    ctx.fillStyle = '#f8f6ee';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, rr, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function readouts(p, th) {
  out.revs.textContent = (th / TAU).toFixed(2);
  out.crank.textContent = `${String(Math.round((th * 180) / Math.PI)).padStart(3, '0')}°`;
  out.speed.textContent = `${String(Math.round(p * MAX_SPEED_MPH)).padStart(2, '0')} mph`;
  const c = Math.cos(th);
  out.pose.textContent = Math.abs(c) > 0.985 ? (c > 0 ? 'Dead centre · front' : 'Dead centre · back') : 'Mid stroke';
  out.run.textContent = String(Math.round(p * 100)).padStart(3, '0');
  out.fill.style.transform = `scaleX(${p})`;
}

function render(p, t) {
  const th = p * TURNS * TAU;
  const travel = th * 78 * u;
  const blur = smooth(p / 0.9);
  const railY = H * 0.862;
  const R = 78 * u;
  const axleY = railY - R;

  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.862);
  sky.addColorStop(0, '#efebe0');
  sky.addColorStop(0.72, '#e7e0cf');
  sky.addColorStop(1, '#ddd5c0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(198,190,170,0.5)';
  ridge(H * 0.505, 0.028, 1.7);
  ctx.fillStyle = 'rgba(186,177,155,0.45)';
  ridge(H * 0.545, 0.022, 4.1);
  ctx.fillStyle = '#d9d2bd';
  ctx.fillRect(0, H * 0.618, W, railY - H * 0.618);

  ctx.fillStyle = '#c8bfa9';
  ctx.fillRect(0, railY + 7 * u, W, H - railY);
  drawPebbles(travel, blur);
  drawSleepers(travel, blur, railY);
  drawStreaks(blur);
  ctx.fillStyle = '#454548';
  ctx.fillRect(0, railY, W, 7 * u);
  ctx.fillStyle = '#cfcabe';
  ctx.fillRect(0, railY, W, 2 * u);

  ctx.fillStyle = 'rgba(40,36,30,0.15)';
  ctx.beginPath();
  ctx.ellipse(W * 0.42, railY + 6 * u, W * 0.33, 9 * u, 0, 0, TAU);
  ctx.fill();

  drawEngine(th, { railY, R, axleY, Rcr: 0.34 * R, barY: axleY - 0.42 * R, Lmain: 1.38 * R, dx1: W * 0.335, ax2: W * 0.445, dx3: W * 0.555 });
  drawSmoke(th, t, blur, axleY, R);
  readouts(p, th);
}

function frame(nowMs) {
  // A frame callback's timestamp is milliseconds: make seconds once, right here.
  const t = nowMs / 1000;
  render(progress, t);
  requestAnimationFrame(frame);
}

if (document.fonts && document.fonts.load) {
  document.fonts.load('700 10px "Inter Var"');
}

layout();
render(0, 0);
window.addEventListener('resize', layout);
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    progress = self.progress;
  },
});
requestAnimationFrame(frame);
