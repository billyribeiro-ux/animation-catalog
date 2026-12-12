/**
 * Scroll-scrubbed hillside cutaway of a mountain railway spiral. The train enters the
 * lower tunnel mouth, climbs a half-turn spiral inside the rock, crosses a stone gallery
 * viaduct that passes directly over its own tail still underground, and exits at the
 * upper portal one level higher. The whole drawing is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ----------------------------------------------------------------------------
const SCRUB = 0.4;       // seconds the drawing lags behind the scroll
const TRACK_VH = 700;    // scroll track height, viewport heights
const CROSS_INTO_DECK = 90;  // design px the nose travels past the crossing at mid-scroll
const M_LO = 1104;       // altitude shown at the lower portal
const M_HI = 1172;       // altitude shown at the upper portal
// ------------------------------------------------------------------------------------------

const W = 1280;
const H = 720;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stages = [...document.querySelectorAll('[data-stage]')];
const readout = document.querySelector('[data-readout]');
const fillBar = document.querySelector('[data-fill]');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// --- The route: approach ramp, lower tunnel, spiral loop, gallery deck, upper tunnel, ledge
const P = [];
const CUM = [0];
const SEGS = [];
let last = null;
function pt(x, y) {
  if (last) CUM.push(CUM[CUM.length - 1] + Math.hypot(x - last[0], y - last[1]));
  else CUM.push(0);
  P.push([x, y]);
  last = [x, y];
}
function seg(x0, y0, x1, y1, n) {
  const i0 = P.length;
  for (let i = 0; i <= n; i++) pt(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
  SEGS.push([i0, P.length - 1]);
}
function arc(cx, cy, r, a0, a1, n) {
  const i0 = P.length;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pt(cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180));
  }
  SEGS.push([i0, P.length - 1]);
}
seg(-320, 676, 248, 570, 26);      // 0 approach ramp
seg(248, 570, 1020, 540, 30);      // 1 lower tunnel
arc(1020, 415, 125, 90, -90, 44);  // 2 spiral loop (half turn, one level up)
seg(1020, 290, 435, 278, 26);      // 3 gallery deck over the cavern
seg(435, 278, 247, 272, 8);        // 4 upper tunnel
seg(247, 272, -40, 266, 12);       // 5 upper trestle ledge
const TOTAL = CUM[CUM.length - 1];
const dPortal = CUM[SEGS[1][0]];
const dLoopStart = CUM[SEGS[2][0]];
const dDeckStart = CUM[SEGS[3][0]];
const dLedgeStart = CUM[SEGS[5][0]];

// Train geometry: at mid-scroll the nose is CROSS_INTO_DECK past the crossing and the
// tail sits directly below it in the lower tunnel — the train length follows from that.
const DM = dDeckStart + CROSS_INTO_DECK;
const dTail = dPortal + ((930 - 248) / (1020 - 248)) * (dLoopStart - dPortal);
const TRAIN = DM - dTail;
const LOCO = 88;
const COACH = 69;
const NCOACH = Math.max(1, Math.round((TRAIN - LOCO) / COACH));
const D0 = ((14 + 320) / (248 + 320)) * dPortal + TRAIN; // tail at x 14 on the ramp
const D1 = dLedgeStart + ((247 - 40) / (247 + 40)) * (TOTAL - dLedgeStart); // nose at x 40 outside

function pos(d) {
  d = clamp(d, 0, TOTAL);
  let lo = 0;
  let hi = CUM.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (CUM[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = Math.max(1e-6, CUM[lo + 1] - CUM[lo]);
  const t = (d - CUM[lo]) / span;
  return {
    x: lerp(P[lo][0], P[lo + 1][0], t),
    y: lerp(P[lo][1], P[lo + 1][1], t),
    a: Math.atan2(P[lo + 1][1] - P[lo][1], P[lo + 1][0] - P[lo][0]),
  };
}
function dist(p) {
  return p < 0.5 ? lerp(D0, DM, smooth(0, 1, p * 2)) : lerp(DM, D1, smooth(0, 1, (p - 0.5) * 2));
}

// --- Static scenery data ------------------------------------------------------------------
const RIDGE = [[250, 240], [420, 150], [640, 92], [860, 130], [1080, 168], [1300, 205]];
function ridgeY(x) {
  if (x <= RIDGE[0][0]) return RIDGE[0][1];
  for (let i = 1; i < RIDGE.length; i++) {
    if (x <= RIDGE[i][0]) {
      const t = (x - RIDGE[i - 1][0]) / (RIDGE[i][0] - RIDGE[i - 1][0]);
      return lerp(RIDGE[i - 1][1], RIDGE[i][1], t);
    }
  }
  return RIDGE[RIDGE.length - 1][1];
}
const daylight = (x, y) => x < 246 || y < ridgeY(x) - 4;

const HATCH = [];
{
  const r = seeded(21);
  let guard = 0;
  while (HATCH.length < 560 && guard < 6000) {
    guard++;
    const x = 252 + r() * 1028;
    const y = 96 + r() * 614;
    if (y < ridgeY(x) + 8) continue;
    HATCH.push([x, y, 7 + r() * 7, r() * Math.PI]);
  }
}
const SNOW = [];
{
  const r = seeded(5);
  for (let i = 0; i < 12; i++) SNOW.push([560 + r() * 170, 100 + r() * 62, 7 + r() * 14]);
}
const PINES = [];
{
  const r = seeded(33);
  for (let i = 0; i < 26; i++) {
    const x = 260 + r() * 1000;
    PINES.push([x, ridgeY(x) + 14 + r() * 30, 9 + r() * 9]);
  }
}

let cssW = 1;
let cssH = 1;
let dpr = 1;
let sc = 1;
let ox = 0;
let oy = 0;
function resize() {
  cssW = Math.max(1, window.innerWidth);
  cssH = Math.max(1, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  sc = Math.min(cssW / W, cssH / H);
  ox = (cssW - W * sc) / 2;
  oy = (cssH - H * sc) / 2;
}

function strokeSeg(k, width, color, alpha = 1) {
  const [i0, i1] = SEGS[k];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(P[i0][0], P[i0][1]);
  for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(P[i][0], P[i][1]);
  ctx.stroke();
  ctx.restore();
}

function plate(text, x, y, anchor, tx, ty) {
  ctx.font = '600 11px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  const w = ctx.measureText(text).width;
  const px = anchor === 'center' ? x - w / 2 : x;
  ctx.fillStyle = 'rgba(16, 11, 8, 0.7)';
  ctx.beginPath();
  ctx.roundRect(px - 9, y - 13, w + 18, 24, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 207, 158, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e8cf9e';
  ctx.fillText(text, px, y + 4);
  ctx.letterSpacing = '0px';
  if (tx !== undefined) {
    ctx.strokeStyle = 'rgba(232, 207, 158, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + w / 2, y + 11);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(232, 207, 158, 0.9)';
    ctx.beginPath();
    ctx.arc(tx, ty, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoach(d, kind) {
  const { x, y, a } = pos(d);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  // Past the spiral the track runs leftward (angle ~181 deg), which would flip the
  // body below the rail; mirror it so the car still rides on top of the rail line.
  if (Math.cos(a) < 0 && d > dDeckStart) ctx.scale(1, -1);
  if (kind === 'coach') {
    ctx.fillStyle = '#1a120c';
    ctx.beginPath();
    ctx.arc(-18, -4, 4.4, 0, Math.PI * 2);
    ctx.arc(18, -4, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5e2c1e';
    ctx.beginPath();
    ctx.roundRect(-32, -25, 64, 17, 3);
    ctx.fill();
    ctx.strokeStyle = '#3a1b12';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#f2c063';
    for (const wx of [-22, -6, 10]) ctx.fillRect(wx, -21, 11, 7);
    ctx.fillStyle = 'rgba(20, 12, 8, 0.55)';
    ctx.fillRect(-32, -25, 64, 4);
  } else {
    ctx.fillStyle = '#1a120c';
    for (const wx of [-30, 0, 28]) {
      ctx.beginPath();
      ctx.arc(wx, -6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4a2318';
    ctx.beginPath();
    ctx.moveTo(38, -10);
    ctx.lineTo(52, -1);
    ctx.lineTo(38, -1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7e2f1e';
    ctx.beginPath();
    ctx.roundRect(-18, -27, 58, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#5e2115';
    ctx.beginPath();
    ctx.roundRect(-46, -41, 30, 32, 3);
    ctx.fill();
    ctx.fillStyle = '#31201a';
    ctx.fillRect(26, -43, 9, 17);
    ctx.fillRect(23, -46, 15, 5);
    ctx.strokeStyle = '#3a1b12';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-46, -41, 30, 32);
    ctx.strokeStyle = '#d9a75c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-16, -25);
    ctx.lineTo(38, -25);
    ctx.stroke();
    ctx.fillStyle = '#f2c063';
    ctx.fillRect(-40, -34, 8, 9);
    ctx.fillRect(-26, -34, 8, 9);
  }
  ctx.restore();
}

function draw(p) {
  const dNose = dist(p);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#2c2430';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);

  // Dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#453a52');
  sky.addColorStop(0.6, '#a67e60');
  sky.addColorStop(1, '#ecc79a');
  ctx.fillStyle = sky;
  ctx.fillRect(-oy / sc, -oy / sc, W + (2 * ox) / sc, 300 + oy / sc);
  const glare = ctx.createRadialGradient(640, 105, 10, 640, 105, 220);
  glare.addColorStop(0, 'rgba(255, 224, 178, 0.34)');
  glare.addColorStop(1, 'rgba(255, 224, 178, 0)');
  ctx.fillStyle = glare;
  ctx.fillRect(300, 0, 760, 260);
  ctx.fillStyle = 'rgba(246, 233, 214, 0.5)';
  for (const [cx, cy] of [[590, 62], [740, 88]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 7, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The mountain
  const rock = ctx.createLinearGradient(0, 92, 0, 720);
  rock.addColorStop(0, '#6b5a4a');
  rock.addColorStop(0.45, '#4a3c30');
  rock.addColorStop(1, '#2b241d');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(250, 240);
  for (const [rx, ry] of RIDGE) ctx.lineTo(rx, ry);
  ctx.lineTo(1300, 720);
  ctx.lineTo(250, 720);
  ctx.lineTo(246, 640);
  ctx.lineTo(250, 560);
  ctx.lineTo(244, 480);
  ctx.lineTo(250, 400);
  ctx.lineTo(246, 320);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [hx, hy, hl, ha] of HATCH) {
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(ha) * hl, hy + Math.sin(ha) * hl);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(246, 238, 222, 0.72)';
  for (const [sx, sy, sr] of SNOW) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * 0.55, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(250, 240, 220, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(250, 240);
  for (const [rx, ry] of RIDGE) ctx.lineTo(rx, ry);
  ctx.stroke();
  ctx.fillStyle = '#1f2a1c';
  for (const [px2, py2, ph] of PINES) {
    ctx.beginPath();
    ctx.moveTo(px2 - ph * 0.5, py2);
    ctx.lineTo(px2, py2 - ph);
    ctx.lineTo(px2 + ph * 0.5, py2);
    ctx.closePath();
    ctx.moveTo(px2 - ph * 0.35, py2 - ph * 0.6);
    ctx.lineTo(px2, py2 - ph * 1.5);
    ctx.lineTo(px2 + ph * 0.35, py2 - ph * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  // Tunnel and gallery tubes through the rock
  for (const k of [1, 2, 3, 4]) {
    strokeSeg(k, 34, '#0f0a07');
    strokeSeg(k, 26, '#1a1310');
  }

  // The cavern with the gallery viaduct
  ctx.fillStyle = '#120e0a';
  ctx.beginPath();
  ctx.moveTo(440, 505);
  ctx.lineTo(440, 332);
  ctx.quadraticCurveTo(520, 240, 660, 230);
  ctx.quadraticCurveTo(800, 240, 880, 332);
  ctx.lineTo(880, 505);
  ctx.closePath();
  ctx.fill();
  const haze = ctx.createLinearGradient(440, 0, 880, 0);
  haze.addColorStop(0, 'rgba(84, 62, 40, 0.16)');
  haze.addColorStop(0.5, 'rgba(84, 62, 40, 0.05)');
  haze.addColorStop(1, 'rgba(84, 62, 40, 0.16)');
  ctx.fillStyle = haze;
  ctx.fill();
  ctx.strokeStyle = 'rgba(122, 96, 64, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(440, 505);
  ctx.lineTo(880, 505);
  ctx.stroke();
  // piers and arches
  for (const px2 of [545, 645, 745, 845]) {
    ctx.fillStyle = '#382c20';
    ctx.fillRect(px2 - 11, 286, 22, 219);
    ctx.strokeStyle = 'rgba(16, 11, 8, 0.5)';
    ctx.lineWidth = 1;
    for (let y = 310; y < 500; y += 26) {
      ctx.beginPath();
      ctx.moveTo(px2 - 11, y);
      ctx.lineTo(px2 + 11, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c2116';
    ctx.fillRect(px2 - 15, 494, 30, 11);
  }
  for (const ax of [595, 695, 795]) {
    ctx.fillStyle = '#17110c';
    ctx.beginPath();
    ctx.arc(ax, 288, 42, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#54432f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, 288, 42, 0, Math.PI);
    ctx.stroke();
  }
  // deck slab
  ctx.fillStyle = '#3f3226';
  ctx.fillRect(436, 272, 448, 15);
  ctx.fillStyle = '#5f4d3a';
  ctx.fillRect(436, 272, 448, 3);
  ctx.fillStyle = '#241b12';
  for (let x = 444; x < 880; x += 22) ctx.fillRect(x, 266, 3, 7);

  // Approach ramp ballast and upper trestle ledge
  strokeSeg(0, 13, '#3a2e20');
  strokeSeg(5, 13, '#3a2e20');
  ctx.strokeStyle = '#2f2318';
  ctx.lineWidth = 3.5;
  for (const bx of [210, 150, 90, 30]) {
    const dy = 272 - ((247 - bx) / 287) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 5, dy + 4);
    ctx.lineTo(bx - 14, 690);
    ctx.moveTo(bx + 5, dy + 4);
    ctx.lineTo(bx + 14, 690);
    ctx.moveTo(bx - 12, dy + 120);
    ctx.lineTo(bx + 12, dy + 120);
    ctx.moveTo(bx - 13, dy + 240);
    ctx.lineTo(bx + 13, dy + 240);
    ctx.stroke();
  }
  // sleepers on the open air sections
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 2;
  for (const k of [0, 5]) {
    const [i0, i1] = SEGS[k];
    const s0 = CUM[i0];
    const s1 = CUM[i1];
    for (let d = s0 + 10; d < s1; d += 15) {
      const { x, y, a } = pos(d);
      ctx.beginPath();
      ctx.moveTo(x - Math.sin(a) * 6, y + Math.cos(a) * 6);
      ctx.lineTo(x + Math.sin(a) * 6, y - Math.cos(a) * 6);
      ctx.stroke();
    }
  }
  // rails along the whole line
  ctx.strokeStyle = '#7b6852';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]);
  ctx.stroke();

  // Portal arches on the cliff face
  for (const [px2, py2, pr] of [[248, 568, 15], [247, 271, 12]]) {
    ctx.fillStyle = '#0f0a07';
    ctx.beginPath();
    ctx.arc(px2, py2, pr, Math.PI, 0);
    ctx.lineTo(px2 + pr, py2 + pr * 0.7);
    ctx.lineTo(px2 - pr, py2 + pr * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6a543c';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // The train
  const cars = [];
  for (let i = 0; i < NCOACH; i++) cars.push({ d: dNose - LOCO - COACH / 2 - COACH * i, kind: 'coach' });
  cars.push({ d: dNose - LOCO / 2, kind: 'loco' });
  const loco = pos(dNose - LOCO / 2);
  const underground = !daylight(loco.x, loco.y);
  if (underground) {
    for (const car of cars) {
      const { x, y } = pos(car.d);
      const glow = ctx.createRadialGradient(x, y - 8, 4, x, y - 8, 56);
      glow.addColorStop(0, 'rgba(255, 190, 110, 0.12)');
      glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 56, y - 64, 112, 112);
    }
  } else {
    const tip = {
      x: loco.x + Math.cos(loco.a) * 30 - Math.sin(loco.a) * -46,
      y: loco.y + Math.sin(loco.a) * 30 + Math.cos(loco.a) * -46,
    };
    for (let k = 0; k < 6; k++) {
      const t = ((p * 26 + k / 6) % 1);
      const px2 = tip.x - Math.cos(loco.a) * t * 38 + Math.sin(p * 9 + k) * 4;
      const py2 = tip.y - t * 46 - 4;
      ctx.fillStyle = `rgba(240, 228, 210, ${(1 - t) * 0.3})`;
      ctx.beginPath();
      ctx.arc(px2, py2, 3 + t * 11, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < cars.length - 1; i++) {
    const a1 = pos(cars[i].d);
    const a2 = pos(cars[i + 1].d);
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(a2.x, a2.y);
  }
  ctx.stroke();
  for (let i = cars.length - 1; i >= 0; i--) drawCoach(cars[i].d, cars[i].kind);

  // The crossing annotation
  ctx.strokeStyle = 'rgba(232, 207, 158, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([3, 6]);
  ctx.beginPath();
  ctx.moveTo(1020, 308);
  ctx.lineTo(1020, 524);
  ctx.stroke();
  ctx.setLineDash([]);

  // Labels
  plate('LOWER PORTAL · 1,104 M', 30, 508, 'left', 240, 556);
  plate('THE SPIRAL · +68 M', 1150, 210, 'center', 1142, 396);
  plate('UPPER PORTAL · 1,172 M', 30, 218, 'left', 236, 266);
  plate('THE SELF-CROSSING', 1020, 416, 'center');
  ctx.font = '600 11px Inter, sans-serif';
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232, 207, 158, 0.75)';
  ctx.fillText('GALLERY VIADUCT', 660, 252);
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'left';
}

function render(p) {
  draw(p);
  const nose = pos(dist(p));
  const alt = Math.round(clamp(M_LO + (570 - nose.y) * ((M_HI - M_LO) / 298), M_LO, M_HI));
  readout.textContent = `${alt.toLocaleString('en-US')} M`;
  fillBar.style.transform = `scaleX(${p})`;
  const t0 = smooth(0.26, 0.34, p);
  const t1 = smooth(0.62, 0.7, p);
  const ops = [1 - t0, t0 * (1 - t1), t1];
  stages.forEach((el, i) => {
    el.style.opacity = String(ops[i]);
    el.style.transform = `translateY(${(1 - ops[i]) * 8}px)`;
  });
}

resize();
const state = { p: 0 };
render(0);

gsap.to(state, {
  p: 1,
  ease: 'none',
  scrollTrigger: { trigger: '.track', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate() {
    render(state.p);
  },
});

window.addEventListener('resize', () => {
  resize();
  render(state.p);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => render(state.p));
