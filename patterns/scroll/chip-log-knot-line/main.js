/**
 * The chip log, a nautical instrument still-life scrubbed by scroll. Stop one pays the
 * weighted wooden chip over the stern rail; stop two streams the knotted tarred line out
 * while a brass sandglass turns and a counter ticks; stop three hauls everything in — the
 * coil on deck, the spent glass, and the knots chalked into the open logbook.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CHIP_R = 300; // radius of the wooden chip, px
const COUNT_MAX = 9; // knots counted by the end of the run
const KNOT_GAP = 150; // px between knots along the paid line
const TILT = -0.3; // how far the glass tips while it is turned, radians
const GLASS_X = 1090; // where the sandglass stands
const GLASS_BASE = 708; // deck line the glass stands on
// ----------------------------------------------------------------------------------------------

const RAIL_Y = 218;
const SEA_Y = 254;
const DECK_Y = 624;
const MONO = 'ui-monospace, Menlo, monospace';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const STARS = [];
for (let i = 0; i < 44; i++) STARS.push([rnd() * 1240 + 20, rnd() * 160 + 10, 0.8 + rnd() * 1.4, 0.25 + rnd() * 0.4]);
const SQUIGGLES = [];
for (let i = 0; i < 6; i++) {
  const pts = [];
  for (let x = -170; x <= -30; x += 14) pts.push([x, -64 + i * 24 + (rnd() - 0.5) * 3]);
  SQUIGGLES.push(pts);
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let DPR = 1, u = 1, ox = 0, oy = 0, lastP = 0;

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  u = Math.min(w / 1280, h / 720);
  ox = (w - 1280 * u) / 2;
  oy = (h - 720 * u) / 2;
}

const quad = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  const m = 1 - t;
  return [m * m * a[0] + 2 * m * t * c[0] + t * t * b[0], m * m * a[1] + 2 * m * t * c[1] + t * t * b[1]];
});
const ropeLen = (pts) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
};
const ropePoint = (pts, s) => {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1];
    const [x2, y2] = pts[i];
    const d = Math.hypot(x2 - x1, y2 - y1);
    if (acc + d >= s) {
      const t = (s - acc) / d;
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    }
    acc += d;
  }
  return pts[pts.length - 1];
};

function strokeRope(pts) {
  const path = () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 8;
  path();
  ctx.stroke();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 5;
  path();
  ctx.stroke();
  ctx.setLineDash([]);
}

function knots(pts, runOff) {
  const L = ropeLen(pts);
  const n = Math.floor((L - runOff) / KNOT_GAP);
  for (let k = 0; k <= n; k++) {
    const s = runOff + k * KNOT_GAP;
    if (s < 50 || s > L - 14) continue;
    const [x, y] = ropePoint(pts, s);
    ctx.strokeStyle = '#cf9d5e';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 8, 0.3, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y + 3);
    ctx.lineTo(x + 5, y - 3);
    ctx.stroke();
  }
}

function drawChip(hx, hy, rot) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(rot);
  const a0 = (15 * Math.PI) / 180;
  const a1 = (112 * Math.PI) / 180;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, CHIP_R, a0, a1);
  ctx.closePath();
  const wg = ctx.createRadialGradient(0, 0, 40, 0, 0, CHIP_R);
  wg.addColorStop(0, '#a1733f');
  wg.addColorStop(1, '#5d3a1e');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(56,32,12,0.28)';
  ctx.lineWidth = 1.5;
  for (const f of [0.32, 0.48, 0.64, 0.8, 0.93]) {
    ctx.beginPath();
    ctx.arc(0, 0, CHIP_R * f, a0 + 0.06, a1 - 0.06);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, CHIP_R - 5, (58 * Math.PI) / 180, (86 * Math.PI) / 180);
  ctx.strokeStyle = '#3b3a3c';
  ctx.lineWidth = 20;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, CHIP_R - 5, (58 * Math.PI) / 180, (86 * Math.PI) / 180);
  ctx.strokeStyle = 'rgba(210,220,228,0.28)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, CHIP_R - 4, a0 + 0.02, a1 - 0.02);
  ctx.strokeStyle = '#c9a24b';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, 7);
  ctx.fillStyle = '#c9a24b';
  ctx.fill();
  ctx.strokeStyle = '#7a5a20';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawGlass(tilt, top, stream, turn) {
  ctx.save();
  ctx.translate(GLASS_X, GLASS_BASE);
  ctx.rotate(tilt);
  const cap = (y) => {
    const g = ctx.createLinearGradient(0, y - 26, 0, y);
    g.addColorStop(0, '#dfb665');
    g.addColorStop(1, '#8a6428');
    ctx.beginPath();
    ctx.roundRect(-64, y - 26, 128, 26, 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#6b4d1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#7a5a24';
    for (const sx of [-44, 0, 44]) {
      ctx.beginPath();
      ctx.arc(sx, y - 13, 2.4, 0, 7);
      ctx.fill();
    }
  };
  const topBulb = () => {
    ctx.beginPath();
    ctx.moveTo(-46, -256);
    ctx.bezierCurveTo(-56, -214, -30, -166, -5, -141);
    ctx.lineTo(5, -141);
    ctx.bezierCurveTo(30, -166, 56, -214, 46, -256);
    ctx.closePath();
  };
  const botBulb = () => {
    ctx.beginPath();
    ctx.moveTo(-5, -141);
    ctx.bezierCurveTo(-30, -116, -56, -68, -46, -26);
    ctx.lineTo(46, -26);
    ctx.bezierCurveTo(56, -68, 30, -116, 5, -141);
    ctx.closePath();
  };
  ctx.strokeStyle = '#a9832f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-58, -26);
  ctx.lineTo(-58, -256);
  ctx.moveTo(58, -26);
  ctx.lineTo(58, -256);
  ctx.stroke();
  cap(-256);
  botBulb();
  ctx.fillStyle = 'rgba(205,228,238,0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(215,235,242,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  botBulb();
  ctx.clip();
  const pileH = 74 * (1 - top);
  ctx.fillStyle = '#e2c78f';
  ctx.beginPath();
  ctx.moveTo(-48, -24);
  ctx.lineTo(0, -26 - pileH);
  ctx.lineTo(48, -24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  topBulb();
  ctx.fillStyle = 'rgba(205,228,238,0.1)';
  ctx.fill();
  ctx.save();
  topBulb();
  ctx.clip();
  ctx.fillStyle = '#e6ca92';
  ctx.fillRect(-60, -141 - 115 * top, 120, 115 * top + 2);
  ctx.restore();
  topBulb();
  ctx.strokeStyle = 'rgba(215,235,242,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (stream > 0.02) {
    ctx.globalAlpha = stream;
    ctx.strokeStyle = '#e6ca92';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -139);
    ctx.lineTo(0, -28 - pileH);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (turn > 0.02) {
    ctx.globalAlpha = turn * 0.75;
    ctx.strokeStyle = '#c9a24b';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -141, 96, 2.4, 3.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -141, 96, -0.7, 0.3);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  cap(-26);
  ctx.beginPath();
  ctx.roundRect(-70, -8, 140, 8, 3);
  ctx.fillStyle = '#7a5a24';
  ctx.fill();
  ctx.restore();
}

function drawCoil(a) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(430, 648);
  for (let i = 4; i >= 0; i--) {
    if (a * 5 < i + 0.6) continue;
    ctx.beginPath();
    ctx.ellipse(0, -i * 11, 150 - i * 16, 36 - i * 5, 0, 0, 7);
    ctx.strokeStyle = '#3a2a1c';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = '#6b4a2c';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.moveTo(150, -2);
  ctx.quadraticCurveTo(210, 34, 248, 24);
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawBook(a, count) {
  if (a <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(820, 612 + (1 - a) * 46);
  ctx.rotate(-0.015);
  ctx.beginPath();
  ctx.roundRect(-196, -100, 392, 204, 8);
  ctx.fillStyle = '#3a2418';
  ctx.fill();
  const page = (dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 8, -88);
    ctx.lineTo(dir * 182, -74);
    ctx.lineTo(dir * 182, 86);
    ctx.lineTo(dir * 8, 100);
    ctx.closePath();
    ctx.fillStyle = '#f3ecd9';
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,74,52,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  page(-1);
  page(1);
  const sg = ctx.createLinearGradient(-40, 0, 40, 0);
  sg.addColorStop(0, 'rgba(90,74,52,0)');
  sg.addColorStop(0.5, 'rgba(90,74,52,0.28)');
  sg.addColorStop(1, 'rgba(90,74,52,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(-40, -92, 80, 196);
  ctx.strokeStyle = 'rgba(74,64,52,0.45)';
  ctx.lineWidth = 1.4;
  for (const pts of SQUIGGLES) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,104,80,0.35)';
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(24, -52 + i * 26);
    ctx.lineTo(168, -52 + i * 26);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a4034';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `500 13px ${MONO}`;
  ctx.fillText('LOG — FORENOON', 26, -58);
  ctx.font = 'italic 700 44px Lora, Georgia, serif';
  ctx.fillText(`${count} kn`, 26, -6);
  ctx.font = 'italic 400 17px Lora, Georgia, serif';
  ctx.fillText('30-second glass', 26, 26);
  ctx.fillText('47 ft 3 in per knot', 26, 52);
  ctx.restore();
}

function render(p) {
  lastP = p;
  const w = ease(seg(p, 0.16, 0.34));
  const h = ease(seg(p, 0.68, 0.84));
  const hx = 580 - 125 * w + (400 - (580 - 125 * w)) * h;
  const hy = 270 + 75 * w + (270 - (270 + 75 * w)) * h;
  const hr = -0.1 * w + (0.05 + 0.1 * w) * h;
  const ww = w * (1 - h);
  const tilt = TILT * ease(seg(p, 0.34, 0.44)) * (1 - ease(seg(p, 0.62, 0.74)));
  const top = 1 - ease(seg(p, 0.34, 0.64));
  const stream = tilt / -TILT;
  const count = Math.round(COUNT_MAX * ease(seg(p, 0.3, 0.88)));
  const segA = ease(seg(p, 0.26, 0.34)) * (1 - ease(seg(p, 0.62, 0.72)));
  const ax = hx + 15 + (860 - hx - 15) * segA;
  const runOff = 40 + 700 * ease(seg(p, 0.3, 0.86));

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, RAIL_Y);
  sky.addColorStop(0, '#0b1420');
  sky.addColorStop(1, '#101d2c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * u, 0, 0, DPR * u, DPR * ox, DPR * oy);

  const moon = ctx.createRadialGradient(1120, 70, 10, 1120, 70, 170);
  moon.addColorStop(0, 'rgba(225,215,180,0.12)');
  moon.addColorStop(1, 'rgba(225,215,180,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(940, -30, 340, 300);
  for (const [x, y, r, a] of STARS) {
    ctx.globalAlpha = a;
    ctx.fillStyle = '#e8e2cf';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // sea
  const seaG = ctx.createLinearGradient(0, SEA_Y, 0, DECK_Y);
  seaG.addColorStop(0, '#0a1e28');
  seaG.addColorStop(1, '#06121a');
  ctx.fillStyle = seaG;
  ctx.fillRect(0, SEA_Y, 1280, DECK_Y - SEA_Y);
  for (let i = 0; i < 4; i++) {
    const yb = 300 + i * 88;
    ctx.strokeStyle = `rgba(210,230,235,${0.07 + i * 0.02})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 24) {
      const yy = yb + Math.sin(x * 0.012 + i * 1.7) * 5;
      if (!x) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // deck
  const deckG = ctx.createLinearGradient(0, DECK_Y, 0, 720);
  deckG.addColorStop(0, '#5a3d26');
  deckG.addColorStop(1, '#402a18');
  ctx.fillStyle = deckG;
  ctx.fillRect(0, DECK_Y, 1280, 720 - DECK_Y);
  ctx.strokeStyle = 'rgba(20,10,4,0.3)';
  ctx.lineWidth = 1.5;
  for (const yb of [664, 688]) {
    ctx.beginPath();
    ctx.moveTo(0, yb);
    ctx.lineTo(1280, yb);
    ctx.stroke();
  }

  // stern rail
  const railG = ctx.createLinearGradient(0, RAIL_Y, 0, RAIL_Y + 36);
  railG.addColorStop(0, '#5a4028');
  railG.addColorStop(1, '#33241a');
  ctx.fillStyle = railG;
  ctx.fillRect(0, RAIL_Y, 1280, 36);
  ctx.strokeStyle = 'rgba(255,235,200,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, RAIL_Y + 1.5);
  ctx.lineTo(1280, RAIL_Y + 1.5);
  ctx.stroke();
  ctx.fillStyle = '#c9a24b';
  for (let x = 110; x < 1280; x += 178) {
    ctx.beginPath();
    ctx.arc(x, RAIL_Y + 18, 5, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,10,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // the sandglass
  drawGlass(tilt, top, stream, tilt / -TILT);

  // bollard and the paid line running out to the chip
  if (segA > 0.02) {
    ctx.beginPath();
    ctx.roundRect(894, 642, 16, 44, 5);
    ctx.fillStyle = '#8a6428';
    ctx.fill();
    ctx.strokeStyle = '#5d421a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(902, 642, 10, 4, 0, 0, 7);
    ctx.fillStyle = '#c9a24b';
    ctx.fill();
    const ptsA = quad([902, 648], [890, 470], [ax, 252], 22);
    strokeRope(ptsA);
    knots(ptsA, runOff);
  }

  // bridle from the rail to the chip's ring
  const ptsB = quad([ax, 252], [(ax + hx) / 2 + 20, (252 + hy) / 2 + 50], [hx, hy], 18);
  strokeRope(ptsB);
  drawChip(hx, hy, hr);

  // waves crossing the chip while it tows astern
  if (ww > 0.03) {
    for (let i = 0; i < 3; i++) {
      const yb = 556 + i * 26;
      ctx.globalAlpha = ww * (0.55 - i * 0.12);
      ctx.strokeStyle = '#9cc4cd';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 330; x <= 780; x += 20) {
        const yy = yb + Math.sin(x * 0.05 + i) * 4;
        if (x === 330) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (h > 0.85) {
    ctx.globalAlpha = (h - 0.85) * 2.2;
    ctx.strokeStyle = 'rgba(170,210,220,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(360, 540);
    ctx.lineTo(356, 566);
    ctx.moveTo(520, 548);
    ctx.lineTo(518, 578);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawCoil(ease(seg(p, 0.68, 0.82)));
  drawBook(ease(seg(p, 0.74, 0.86)), count);

  ctx.font = `600 19px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e7c778';
  ctx.fillText(`KNOTS OUT ${String(count).padStart(2, '0')}`, 64, RAIL_Y + 19);
}

layout();
render(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    render(self.progress);
  },
});

document.fonts.ready.then(() => render(lastP));
window.addEventListener('resize', () => {
  layout();
  render(lastP);
});
