/**
 * Acid etch — resist and bite. A scroll-scrubbed etching bench: a scribed wax-ground
 * copperplate hangs from a gantry, lowers into the nitric bath where bubbles stream off
 * the letter strokes while the bite timer runs, then lifts and a rinse sheet strips the
 * ground to reveal the word etched into the copper, ready for the press. Every frame is
 * drawn from the scroll progress alone.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 560;    // scroll track height, in viewport heights
const WORD = 'BITE';     // the word scribed into the wax ground
const BITE_SECONDS = 150; // bite time the readout counts up to
const BUBBLES = 150;     // bubbles streaming off the strokes at full bite
const AMBIENT = 26;      // bubbles rising in the open bath
const STROKE = 15;       // scribed stroke width in px at 720p
// ----------------------------------------------------------------------------------------------

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// Monoline letterforms in a 7-unit-tall box; paths are polylines rounded when sampled.
const LETTERS = {
  B: {
    w: 4.2,
    paths: [
      [[0, 0], [0, 7]],
      [[0, 0], [2.1, 0.1], [3.3, 0.9], [3.3, 2.3], [2.3, 3.5], [0, 3.5]],
      [[0, 3.5], [2.5, 3.5], [3.85, 4.4], [3.85, 6.0], [2.7, 7], [0, 7]],
    ],
  },
  I: {
    w: 1.5,
    paths: [
      [[0, 0], [0, 7]],
      [[-0.7, 0], [0.7, 0]],
      [[-0.7, 7], [0.7, 7]],
    ],
  },
  T: {
    w: 4.4,
    paths: [
      [[0, 0], [4.4, 0]],
      [[2.2, 0], [2.2, 7]],
    ],
  },
  E: {
    w: 4.2,
    paths: [
      [[4.2, 0], [0, 0], [0, 7], [4.2, 7]],
      [[0, 3.5], [3.2, 3.5]],
    ],
  },
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const timerEl = document.querySelector('[data-timer]');
const steps = [...document.querySelectorAll('[data-step]')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Round a polyline: interior vertices become short quadratic arcs.
function samplePath(pts) {
  const out = [];
  if (pts.length === 2) {
    for (let i = 0; i <= 16; i++) {
      const f = i / 16;
      out.push([lerp(pts[0][0], pts[1][0], f), lerp(pts[0][1], pts[1][1], f)]);
    }
    return out;
  }
  out.push([pts[0][0], pts[0][1]]);
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const r1 = [p[0] + (pts[i - 1][0] - p[0]) * 0.35, p[1] + (pts[i - 1][1] - p[1]) * 0.35];
    const r2 = [p[0] + (pts[i + 1][0] - p[0]) * 0.35, p[1] + (pts[i + 1][1] - p[1]) * 0.35];
    for (let k = 1; k <= 9; k++) {
      const f = k / 10;
      out.push([
        (1 - f) * (1 - f) * r1[0] + 2 * (1 - f) * f * p[0] + f * f * r2[0],
        (1 - f) * (1 - f) * r1[1] + 2 * (1 - f) * f * p[1] + f * f * r2[1],
      ]);
    }
  }
  out.push([pts[pts.length - 1][0], pts[pts.length - 1][1]]);
  return out;
}

function makeSub(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum, len: cum[cum.length - 1] };
}

function pointAt(sub, f) {
  const d = f * sub.len;
  for (let i = 1; i < sub.pts.length; i++) {
    if (sub.cum[i] >= d) {
      const seg = sub.cum[i] - sub.cum[i - 1] || 1;
      const t = (d - sub.cum[i - 1]) / seg;
      return [
        sub.pts[i - 1][0] + (sub.pts[i][0] - sub.pts[i - 1][0]) * t,
        sub.pts[i - 1][1] + (sub.pts[i][1] - sub.pts[i - 1][1]) * t,
      ];
    }
  }
  return sub.pts[sub.pts.length - 1];
}

const G = {};
let SUBS = [];
let POOL = [];
let AMB = [];
let FOAM = [];
let FLAKES = [];

function buildWord() {
  SUBS = [];
  const letters = WORD.split('');
  const gap = 1.9;
  const total = letters.reduce((a, ch) => a + LETTERS[ch].w, 0) + gap * (letters.length - 1);
  const sc = (G.plate.w * 0.8) / total;
  let x = -(total * sc) / 2;
  const yTop = -(7 * sc) / 2;
  for (const ch of letters) {
    const def = LETTERS[ch];
    for (const path of def.paths) {
      SUBS.push(makeSub(samplePath(path.map(([px, py]) => [x + px * sc, yTop + py * sc]))));
    }
    x += (def.w + gap) * sc;
  }
}

function buildPools() {
  const lens = SUBS.map((s) => s.len);
  const total = lens.reduce((a, b) => a + b, 0);
  POOL = [];
  for (let i = 0; i < BUBBLES; i++) {
    let r = Math.random() * total;
    let si = 0;
    while (si < lens.length - 1 && r > lens[si]) {
      r -= lens[si];
      si++;
    }
    POOL.push({ si, f: Math.random(), spd: 0.5 + Math.random() * 0.6, r: 2 + Math.random() * 3.5, seed: Math.random() * 10 });
  }
  AMB = [];
  for (let i = 0; i < AMBIENT; i++) {
    AMB.push({
      x: lerp(G.cav.x0 + 24 * G.U, G.cav.x1 - 24 * G.U, Math.random()),
      y: lerp(G.surfY + 24 * G.U, G.cav.y1 - 14 * G.U, Math.random()),
      spd: 0.35 + Math.random() * 0.5,
      r: 1.6 + Math.random() * 2.6,
      seed: Math.random() * 10,
    });
  }
  FOAM = [];
  for (let i = 0; i < 44; i++) {
    FOAM.push({ f: Math.random(), r: 3 + Math.random() * 6, s: Math.random() * 9 });
  }
  FLAKES = [];
  for (let i = 0; i < 7; i++) {
    FLAKES.push({
      lx: (Math.random() - 0.5) * G.plate.w * 0.8,
      ly: (Math.random() - 0.5) * G.plate.h * 0.7,
      off: Math.random() * 40 - 20,
      spin: Math.random() * 2 - 1,
    });
  }
}

function layout() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const u = Math.max(0.75, Math.min(1.25, Math.min(w / 1280, h / 720)));
  G.U = u; G.w = w; G.h = h;
  G.floorY = 0.9 * h;
  G.tank = { x0: 0.4 * w, x1: 0.94 * w, y0: 0.42 * h, y1: 0.86 * h };
  G.cav = { x0: G.tank.x0 + 18 * u, x1: G.tank.x1 - 18 * u, y0: G.tank.y0 + 16 * u, y1: G.tank.y1 - 12 * u };
  G.surfY = 0.52 * h;
  G.plate = { cx: 0.66 * w, w: 470 * u, h: 200 * u };
  G.upBot = 0.4 * h;
  G.dnBot = 0.835 * h;
  G.endBot = 0.385 * h;
  G.beamY = 0.05 * h;
  buildWord();
  buildPools();
}

function strokePass(wd, col) {
  ctx.lineWidth = wd;
  ctx.strokeStyle = col;
  for (const sub of SUBS) {
    ctx.beginPath();
    ctx.moveTo(sub.pts[0][0], sub.pts[0][1]);
    for (let i = 1; i < sub.pts.length; i++) ctx.lineTo(sub.pts[i][0], sub.pts[i][1]);
    ctx.stroke();
  }
}

function strokeScribed() {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  strokePass(STROKE - 2, '#d99a5e');
  strokePass(5, 'rgba(255, 226, 180, 0.5)');
}

function strokeEtched() {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.translate(2.5, 2.5);
  strokePass(STROKE + 2, 'rgba(56, 40, 18, 0.55)');
  ctx.restore();
  strokePass(STROKE, '#33291c');
  ctx.save();
  ctx.translate(-2, -2);
  strokePass(4, 'rgba(240, 200, 140, 0.45)');
  ctx.restore();
}

function drawWall() {
  const { w, h, U } = G;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f2ecdd');
  g.addColorStop(1, '#eae3cf');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(150, 138, 110, 0.16)';
  ctx.lineWidth = 1;
  for (let y = 0.12 * h; y < G.floorY - 8; y += 0.11 * h) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#e4dcc6';
  ctx.fillRect(0, G.floorY, w, h - G.floorY);
  ctx.strokeStyle = 'rgba(120, 105, 75, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, G.floorY);
  ctx.lineTo(w, G.floorY);
  ctx.stroke();
  void U;
}

function drawGantry(tilt, topY) {
  const { w, U } = G;
  const cx = G.plate.cx;
  ctx.fillStyle = '#4b453b';
  ctx.fillRect(0.46 * w, G.beamY, 0.44 * w, 14 * U);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let x = 0.47 * w; x < 0.9 * w; x += 60 * U) {
    ctx.fillRect(x, G.beamY + 5 * U, 3, 3);
  }
  ctx.fillStyle = '#3d3830';
  ctx.fillRect(cx - 32 * U, G.beamY + 14 * U, 64 * U, 16 * U);
  const trolY = G.beamY + 30 * U;
  const cox = G.plate.w * 0.34;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  for (const s of [-1, 1]) {
    const px = cx + s * cox * cosT;
    const py = topY + 6 * U + s * cox * sinT;
    ctx.setLineDash([7 * U, 6 * U]);
    ctx.strokeStyle = '#6b6456';
    ctx.lineWidth = 2.2 * U;
    ctx.beginPath();
    ctx.moveTo(cx + s * 30 * U, trolY);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);
    ctx.fillStyle = '#3d3830';
    ctx.fillRect(-9 * U, -4 * U, 18 * U, 12 * U);
    ctx.restore();
  }
}

function drawTank() {
  const { U } = G;
  ctx.fillStyle = '#1e2419';
  ctx.beginPath();
  ctx.roundRect(G.cav.x0, G.cav.y0, G.cav.x1 - G.cav.x0, G.cav.y1 - G.cav.y0, 8 * U);
  ctx.fill();
  const lg = ctx.createLinearGradient(0, G.surfY, 0, G.cav.y1);
  lg.addColorStop(0, 'rgba(222, 233, 140, 0.94)');
  lg.addColorStop(1, 'rgba(176, 190, 94, 0.96)');
  ctx.fillStyle = lg;
  ctx.fillRect(G.cav.x0, G.surfY, G.cav.x1 - G.cav.x0, G.cav.y1 - G.surfY);
}

function drawPlate(p, botY, tilt, wax, plateY) {
  const { U } = G;
  const W2 = G.plate.w / 2;
  const H2 = G.plate.h / 2;
  ctx.save();
  ctx.translate(G.plate.cx, plateY);
  ctx.rotate(tilt);

  ctx.beginPath();
  ctx.roundRect(-W2, -H2, G.plate.w, G.plate.h, 6 * U);
  ctx.fillStyle = '#c07a45';
  ctx.fill();
  ctx.strokeStyle = '#8f5a2e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = '#8a5a30';
  ctx.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    const yy = -H2 + 10 * U + (i / 13) * (G.plate.h - 20 * U);
    ctx.beginPath();
    ctx.moveTo(-W2 + 8 * U, yy);
    ctx.lineTo(W2 - 8 * U, yy + 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  if (wax > 0.01) {
    ctx.globalAlpha = wax;
    ctx.beginPath();
    ctx.roundRect(-W2 + 7 * U, -H2 + 7 * U, G.plate.w - 14 * U, G.plate.h - 14 * U, 4 * U);
    ctx.fillStyle = '#37312a';
    ctx.fill();
    strokeScribed();
    ctx.globalAlpha = 1;
  }
  if (wax < 0.99) {
    ctx.globalAlpha = 1 - wax;
    strokeEtched();
    ctx.globalAlpha = 1;
  }

  const subTopLocal = G.surfY - plateY;
  if (botY > G.surfY && subTopLocal < H2) {
    const top = Math.max(-H2, subTopLocal);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-W2, top, G.plate.w, H2 - top);
    ctx.clip();
    ctx.fillStyle = 'rgba(160, 176, 74, 0.3)';
    ctx.fillRect(-W2, -H2, G.plate.w, G.plate.h);
    ctx.fillStyle = 'rgba(96, 116, 38, 0.14)';
    ctx.fillRect(-W2, subTopLocal + 26 * U, G.plate.w, G.plate.h);
    ctx.restore();
  }
  ctx.restore();
}

function drawBubbles(p, nowS, fizz, plateY, botY) {
  const { U } = G;
  const cx = G.plate.cx;
  for (const b of POOL) {
    const sub = SUBS[b.si];
    if (!sub) continue;
    const local = pointAt(sub, b.f);
    const sxp = cx + local[0];
    const syp = plateY + local[1];
    if (syp < G.surfY + 6) continue;
    const yOff = (nowS * b.spd * (0.55 + 0.8 * fizz) + b.seed * 3.7) % 1;
    const y = syp - yOff * (syp - G.surfY + 4);
    const x = sxp + Math.sin(nowS * 2.1 + b.seed * 7) * 3.5;
    const a = fizz * (1 - smoothstep(0.93, 1, yOff));
    const r = b.r * (0.55 + 0.6 * yOff) * U;
    ctx.globalAlpha = 0.72 * a;
    ctx.fillStyle = '#fafcec';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55 * a;
    ctx.strokeStyle = '#7a8c34';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (const b of AMB) {
    const yOff = (nowS * b.spd + b.seed * 3.1) % 1;
    const y = b.y - yOff * (b.y - G.surfY + 4);
    const x = b.x + Math.sin(nowS * 1.8 + b.seed * 5) * 3;
    const a = 0.4 * (1 - smoothstep(0.9, 1, yOff));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fafcec';
    ctx.beginPath();
    ctx.arc(x, y, b.r * U, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  void p;
  void botY;
}

function drawFoam(nowS, fizz) {
  const { U } = G;
  const foamA = 0.1 + 0.78 * fizz;
  for (const fb of FOAM) {
    const fx = G.cav.x0 + fb.f * (G.cav.x1 - G.cav.x0);
    const fy = G.surfY + Math.sin(nowS * 1.7 + fb.s) * 2.5;
    ctx.globalAlpha = foamA;
    ctx.beginPath();
    ctx.arc(fx, fy, fb.r * U, 0, Math.PI * 2);
    ctx.fillStyle = '#f3f6d9';
    ctx.fill();
    ctx.globalAlpha = foamA * 0.7;
    ctx.strokeStyle = '#82963c';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.globalAlpha = Math.min(1, 0.35 + fizz * 0.6);
  ctx.strokeStyle = '#8c9e42';
  ctx.lineWidth = 2 * U;
  ctx.beginPath();
  ctx.moveTo(G.cav.x0, G.surfY);
  ctx.lineTo(G.cav.x1, G.surfY);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTankFront(nowS) {
  const { U, w } = G;
  ctx.save();
  ctx.beginPath();
  ctx.rect(G.cav.x0, G.cav.y0, G.cav.x1 - G.cav.x0, G.cav.y1 - G.cav.y0);
  ctx.clip();
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(G.cav.x0 + 60 * U, G.cav.y0);
  ctx.rotate(0.18);
  ctx.fillRect(0, -40, 26 * U, G.cav.y1 - G.cav.y0 + 120);
  ctx.translate(80 * U, 0);
  ctx.fillRect(0, -40, 10 * U, G.cav.y1 - G.cav.y0 + 120);
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.strokeStyle = '#4a5240';
  ctx.lineWidth = 9 * U;
  ctx.beginPath();
  ctx.roundRect(G.tank.x0, G.tank.y0, G.tank.x1 - G.tank.x0, G.tank.y1 - G.tank.y0, 10 * U);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(46, 53, 39, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(G.tank.x0 - 2, G.tank.y0 - 2, G.tank.x1 - G.tank.x0 + 4, G.tank.y1 - G.tank.y0 + 4, 12 * U);
  ctx.stroke();
  ctx.fillStyle = '#4a5240';
  ctx.fillRect(G.tank.x0 + 70 * U, G.tank.y1, 26 * U, G.floorY - G.tank.y1);
  ctx.fillRect(G.tank.x1 - 96 * U, G.tank.y1, 26 * U, G.floorY - G.tank.y1);
  ctx.fillStyle = 'rgba(40, 34, 20, 0.12)';
  ctx.beginPath();
  ctx.ellipse(G.tank.x0 + (G.tank.x1 - G.tank.x0) / 2, G.floorY + 6 * U, (G.tank.x1 - G.tank.x0) * 0.52, 10 * U, 0, 0, Math.PI * 2);
  ctx.fill();

  const chipW2 = 118 * U;
  const chipX = w - chipW2 - 60 * U;
  const chipY = G.floorY - 62 * U;
  ctx.fillStyle = '#e7ecae';
  ctx.strokeStyle = '#5a6640';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(chipX, chipY, chipW2, 30 * U, 5 * U);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2e3527';
  ctx.font = `600 ${10 * U}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NITRIC №3 · 21°C', chipX + chipW2 / 2, chipY + 15 * U);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  void nowS;
}

function drawRinse(p, nowS, botY, rinseA) {
  const { U } = G;
  const swing = smoothstep(0.845, 0.875, p) * (1 - smoothstep(0.93, 0.97, p));
  if (swing <= 0.01) return;
  const slide = (1 - swing) * 260 * U;
  const barX = G.plate.cx + slide;
  const barY = G.beamY + 26 * U;
  ctx.fillStyle = '#6a645a';
  ctx.beginPath();
  ctx.roundRect(barX - 190 * U, barY, 380 * U, 8 * U, 4 * U);
  ctx.fill();
  ctx.fillStyle = '#57524a';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(barX + i * 52 * U - 2, barY + 8 * U, 4, 6 * U);
  }
  if (rinseA > 0.01) {
    const y0 = barY + 14 * U;
    const y1 = botY - 8 * U;
    ctx.globalAlpha = 0.32 * rinseA;
    ctx.fillStyle = '#f4f7e2';
    ctx.beginPath();
    ctx.moveTo(barX - 175 * U, y0);
    ctx.lineTo(barX + 175 * U, y0);
    ctx.lineTo(barX + 118 * U, y1);
    ctx.lineTo(barX - 118 * U, y1);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.45 * rinseA;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const x = barX - 120 * U + i * 80 * U;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x + 14, y1);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.5 * rinseA;
    ctx.fillStyle = '#ffffff';
    const bob = Math.sin(nowS * 9) * 3;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(barX - 130 * U + i * 52 * U, y1 + 4 * U + bob, 3 * U, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawFlakes(p, plateY) {
  const { U } = G;
  if (p <= 0.85 || p >= 0.95) return;
  for (let i = 0; i < FLAKES.length; i++) {
    const fl = FLAKES[i];
    const fk = clamp01((p - 0.852 - i * 0.009) / 0.055);
    if (fk <= 0 || fk >= 1) continue;
    ctx.save();
    ctx.translate(G.plate.cx + fl.lx + fl.off * U * fk, plateY + fl.ly + fk * 300 * U);
    ctx.rotate(fl.spin * fk * 5);
    ctx.globalAlpha = (1 - fk) * 0.9;
    ctx.fillStyle = '#37312a';
    ctx.beginPath();
    ctx.moveTo(-6 * U, -3 * U);
    ctx.lineTo(5 * U, -5 * U);
    ctx.lineTo(7 * U, 3 * U);
    ctx.lineTo(-3 * U, 5 * U);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawDrops(p, nowS, botY) {
  const { U } = G;
  if (p <= 0.72) return;
  for (let i = 0; i < 9; i++) {
    const dph = ((nowS * 130 + i * 89) % 230) / 230;
    const dx = G.plate.cx - G.plate.w / 2 + 14 * U + ((i * 53) % (G.plate.w - 28 * U));
    const y = botY + 4 * U + dph * 230 * U;
    ctx.globalAlpha = (1 - dph) * 0.7;
    ctx.fillStyle = '#f6f9e8';
    ctx.beginPath();
    ctx.arc(dx + Math.sin(nowS * 3 + i) * 2, y, 2.4 * U, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render(p, nowS) {
  if (!G.w) return;
  const { w, h, U } = G;
  const lower = smoothstep(0.07, 0.3, p);
  const lift = smoothstep(0.66, 0.84, p);
  let botY = lerp(G.upBot, G.dnBot, lower);
  botY = lerp(botY, G.endBot, lift);
  const tilt = 0.03 * smoothstep(0.955, 1, p);
  const plateY = botY - G.plate.h / 2;
  const topY = botY - G.plate.h;
  const fizz = smoothstep(0.16, 0.3, p) * (1 - smoothstep(0.62, 0.8, p));
  const wax = 1 - smoothstep(0.85, 0.93, p);
  const rinseA = smoothstep(0.845, 0.865, p) * (1 - smoothstep(0.92, 0.945, p));
  const timer = clamp01((p - 0.3) / 0.66) * BITE_SECONDS;

  drawWall();
  drawGantry(tilt, topY);
  drawTank();
  if (botY > G.surfY) {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#2c331e';
    ctx.beginPath();
    ctx.ellipse(G.plate.cx, G.cav.y1 - 8 * U, G.plate.w * 0.46, 12 * U, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  drawPlate(p, botY, tilt, wax, plateY);
  drawBubbles(p, nowS, fizz, plateY, botY);
  drawFoam(nowS, fizz);
  drawTankFront(nowS);
  drawRinse(p, nowS, botY, rinseA);
  drawFlakes(p, plateY);
  drawDrops(p, nowS, botY);

  const status = p < 0.07 ? 'SCRIBED · READY' : p < 0.3 ? 'LOWERING' : p < 0.66 ? 'BITE' : p < 0.84 ? 'LIFTING' : p < 0.96 ? 'RINSE' : 'READY FOR PRESS';
  const mm = String(Math.floor(timer / 60)).padStart(2, '0');
  const ss = String(Math.floor(timer % 60)).padStart(2, '0');
  const tstr = `${mm}:${ss} · 21°C`;
  if (render.lastStatus !== status) {
    render.lastStatus = status;
    statusEl.textContent = status;
  }
  if (render.lastTimer !== tstr) {
    render.lastTimer = tstr;
    timerEl.textContent = tstr;
  }
  const idx = p < 0.07 ? 0 : p < 0.84 ? 1 : 2;
  if (render.lastStep !== idx) {
    render.lastStep = idx;
    steps.forEach((el, i) => el.classList.toggle('on', i === idx));
  }
}

const proxy = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
  },
}).to(proxy, { p: 1, ease: 'none', duration: 1 }, 0);

layout();
render(0, 0);

function frame(now) {
  render(clamp01(proxy.p), now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
