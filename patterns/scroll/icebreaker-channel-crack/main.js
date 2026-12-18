/**
 * Icebreaker opening a channel, seen from above. Scroll drives the ship north onto an ice
 * sheet: radial cracks run out from the bow, then the floe hinges apart along the channel
 * and the convoy follows through black water between blue-green fracture faces. The whole
 * frame is a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const CRACK_AT = 0.16; // progress where the first cracks leave the bow
const CRACK_SPAN = 0.4; // progress the crack fan takes to spread fully
const SPLIT_AT = 0.55; // progress where the floe splits along the channel
const OPEN_SPAN = 0.16; // progress the channel takes to open fully
const CHANNEL_W = 150; // half-width of the channel at the bottom of the frame, px
const ROT_MAX = 0.02; // radians each floe half swings apart
const CONVOY_AT = 0.78; // progress where the convoy enters the channel
// ----------------------------------------------------------------------------------------------

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);

let seed = 20260114;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Precomputed, deterministic scenery
const EDGE = [];
for (let x = -420; x <= 1700; x += 60) EDGE.push([x, 566 + Math.sin(x * 0.013) * 7 + (rnd() - 0.5) * 9]);
const CREVASSE = [];
for (let i = 0; i < 16; i++) {
  const x = rnd() * 1900 - 420;
  const y = 30 + rnd() * 400;
  const a = rnd() * Math.PI;
  const l = 110 + rnd() * 210;
  CREVASSE.push([x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4]);
}
const PATCHES = [];
for (let i = 0; i < 12; i++) PATCHES.push([rnd() * 1900 - 420, 20 + rnd() * 430, 26 + rnd() * 60, 10 + rnd() * 22, rnd() * Math.PI]);
const CRACKS = [];
for (let i = 0; i < 9; i++) {
  let ang = -Math.PI * (0.12 + (0.76 * i) / 8) + (rnd() - 0.5) * 0.14;
  const pts = [[0, 0]];
  for (let s = 0; s < 13; s++) {
    ang += (rnd() - 0.5) * 0.3;
    const l = 16 + rnd() * 20;
    const [px, py] = pts[pts.length - 1];
    pts.push([px + Math.cos(ang) * l, py + Math.sin(ang) * l]);
  }
  CRACKS.push(pts);
}
const BITS = [];
for (let i = 0; i < 7; i++) BITS.push([640 + (rnd() - 0.5) * 110, 520 + rnd() * 180, 10 + rnd() * 16, (rnd() - 0.5) * 2, rnd() * Math.PI]);

const edgeY = (x) => {
  const i = Math.max(0, Math.min(EDGE.length - 2, Math.floor((x + 420) / 60)));
  const [x0, y0] = EDGE[i];
  const [x1, y1] = EDGE[i + 1];
  return y0 + ((y1 - y0) * (x - x0)) / 60;
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipEl = document.querySelector('[data-chip]');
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

function vessel(x, y, s, hull, deck) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(14, -40, 18, -10, 18, 26);
  ctx.lineTo(18, 52);
  ctx.quadraticCurveTo(0, 58, -18, 52);
  ctx.lineTo(-18, 26);
  ctx.bezierCurveTo(-18, -10, -14, -40, 0, -64);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,25,35,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.bezierCurveTo(10, -36, 13, -8, 13, 20);
  ctx.lineTo(13, 48);
  ctx.quadraticCurveTo(0, 52, -13, 48);
  ctx.lineTo(-13, 20);
  ctx.bezierCurveTo(-13, -8, -10, -36, 0, -52);
  ctx.closePath();
  ctx.fillStyle = deck;
  ctx.fill();
  ctx.fillStyle = '#f2f4f6';
  ctx.fillRect(-9, -8, 18, 40);
  ctx.fillStyle = '#1d2b36';
  ctx.fillRect(-9, -2, 18, 7);
  ctx.fillStyle = '#b8452f';
  ctx.fillRect(-6, 36, 12, 16);
  ctx.fillStyle = '#16222c';
  ctx.fillRect(-6, 36, 12, 4);
  ctx.beginPath();
  ctx.arc(0, -16, 3, 0, 7);
  ctx.fillStyle = '#1d2b36';
  ctx.fill();
  ctx.restore();
}

function slab(side, bowY, open) {
  const yTop = Math.max(360, bowY + 40);
  const yB0 = yTop + 20;
  const xT = 640 - side * 12;
  const chanX = (y) => 640 + side * (6 + CHANNEL_W * open * ((y - yB0) / (760 - yB0)));
  let fy = 566;
  let fx = chanX(fy);
  fy = edgeY(fx);

  ctx.save();
  ctx.translate(640, bowY);
  ctx.rotate(-side * ROT_MAX * open);
  ctx.translate(-640, -bowY);

  ctx.beginPath();
  ctx.moveTo(-420, -120);
  ctx.lineTo(xT, -120);
  ctx.lineTo(xT, yB0);
  ctx.lineTo(chanX(yB0), yB0);
  ctx.lineTo(fx, fy);
  for (const [ex, ey] of EDGE) if (side === -1 ? ex < fx - 20 : ex > fx + 20) ctx.lineTo(ex, ey);
  ctx.lineTo(side === -1 ? -420 : 1700, fy);
  ctx.lineTo(side === -1 ? -420 : 1700, -120);
  ctx.closePath();
  ctx.clip();

  const g = ctx.createLinearGradient(180, -100, 1150, 470);
  g.addColorStop(0, '#f5fafc');
  g.addColorStop(1, '#d3e6ee');
  ctx.fillStyle = g;
  ctx.fillRect(-420, -120, 2140, 620);

  ctx.strokeStyle = 'rgba(96,138,158,0.13)';
  ctx.lineWidth = 2;
  for (const [x1, y1, x2, y2] of CREVASSE) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const [x, y, rx, ry, rot] of PATCHES) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, 7);
    ctx.fill();
  }

  // fracture face along the cut, the blue-green edge of the floe
  if (open > 0.01) {
    const n = 13;
    const inx = side * n;
    const px = 640 + side * 6;
    ctx.beginPath();
    ctx.moveTo(px, yB0);
    ctx.lineTo(fx, fy + 4);
    ctx.lineTo(fx + inx, fy + 4);
    ctx.lineTo(px + inx, yB0);
    ctx.closePath();
    const fg = ctx.createLinearGradient(px, 0, px + inx, 0);
    fg.addColorStop(0, '#6ff0da');
    fg.addColorStop(0.45, '#17a08e');
    fg.addColorStop(1, '#0a5a56');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,230,208,0.28)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(px, yB0);
    ctx.lineTo(fx, fy + 4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,255,236,0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(px, yB0);
    ctx.lineTo(fx, fy + 4);
    ctx.stroke();
  }

  // the floe's south edge
  ctx.strokeStyle = 'rgba(58,102,124,0.3)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  EDGE.forEach(([ex, ey], i) => (i ? ctx.lineTo(ex, ey) : ctx.moveTo(ex, ey)));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  EDGE.forEach(([ex, ey], i) => (i ? ctx.lineTo(ex, ey) : ctx.moveTo(ex, ey)));
  ctx.stroke();
  ctx.restore();
}

function render(p) {
  lastP = p;
  const bowY = 566 - 266 * p;
  const open = ease(seg(p, SPLIT_AT, SPLIT_AT + OPEN_SPAN));
  const crackP = ease(seg(p, CRACK_AT, CRACK_AT + CRACK_SPAN));

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sea = ctx.createLinearGradient(0, 200, 0, 720);
  sea.addColorStop(0, '#123042');
  sea.addColorStop(1, '#050b11');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, canvas.width / DPR, canvas.height / DPR);
  ctx.setTransform(DPR * u, 0, 0, DPR * u, DPR * ox, DPR * oy);

  slab(-1, bowY, open);
  slab(1, bowY, open);

  // radial cracks running out from the bow
  if (crackP > 0.01) {
    ctx.lineCap = 'round';
    for (const pts of CRACKS) {
      const n = Math.max(2, Math.round(crackP * (pts.length - 1)) + 1);
      const draw = () => {
        ctx.beginPath();
        ctx.moveTo(640, bowY);
        for (let i = 1; i < n; i++) ctx.lineTo(640 + pts[i][0], bowY + pts[i][1]);
        ctx.stroke();
      };
      ctx.strokeStyle = 'rgba(24,68,88,0.2)';
      ctx.lineWidth = 4.5;
      draw();
      ctx.strokeStyle = 'rgba(126,214,232,0.9)';
      ctx.lineWidth = 1.7;
      draw();
    }
  }

  // ice dust at the bow while she rides the sheet
  const burstA = 0.55 * (1 - ease(seg(p, SPLIT_AT, SPLIT_AT + 0.12)));
  if (burstA > 0.02) {
    ctx.globalAlpha = burstA;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 6; i++) {
      const a = -0.4 + (i / 5) * Math.PI * 0.8;
      ctx.beginPath();
      ctx.moveTo(640 + Math.cos(a) * 10, bowY - 2 + Math.sin(a) * 6);
      ctx.lineTo(640 + Math.cos(a) * 26, bowY - 2 + Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // wake while she is still shipping water astern
  const wakeA = 1 - ease(seg(p, 0.06, 0.34));
  if (wakeA > 0.02) {
    const sy = bowY + 150;
    ctx.globalAlpha = wakeA * 0.6;
    ctx.strokeStyle = 'rgba(235,246,250,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(632, sy);
    ctx.quadraticCurveTo(600, sy + 40, 560, sy + 110);
    ctx.moveTo(648, sy);
    ctx.quadraticCurveTo(680, sy + 40, 720, sy + 110);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,250,252,0.8)';
    ctx.beginPath();
    ctx.ellipse(640, sy + 6, 14, 8, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // channel foam and drifting floe fragments
  if (open > 0.03) {
    ctx.globalAlpha = open * 0.4;
    ctx.strokeStyle = 'rgba(235,246,250,0.9)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const x = 612 + i * 28;
      ctx.beginPath();
      for (let y = bowY + 160; y <= 740; y += 26) {
        const xx = x + Math.sin(y * 0.05 + i * 2) * 7;
        if (y === bowY + 160) ctx.moveTo(xx, y); else ctx.lineTo(xx, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const [x, y, s, spin, r0] of BITS) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, open * 1.5);
      ctx.translate(x, y);
      ctx.rotate(r0 + open * spin);
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.lineTo(-s * 0.4, -s * 0.7);
      ctx.lineTo(s * 0.5, -s * 0.6);
      ctx.lineTo(s, 0);
      ctx.lineTo(s * 0.3, s * 0.6);
      ctx.lineTo(-s * 0.5, s * 0.5);
      ctx.closePath();
      ctx.fillStyle = '#eef6f8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(23,160,142,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = open * 0.5;
    ctx.fillStyle = 'rgba(240,250,252,0.85)';
    ctx.beginPath();
    ctx.ellipse(640, bowY + 150, 30, 14, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // the icebreaker, and the convoy following in her channel
  vessel(640, bowY + 74, 1.15, '#c8402c', '#e9e6dd');
  for (let i = 0; i < 2; i++) {
    const a = ease(seg(p, CONVOY_AT + i * 0.07, CONVOY_AT + i * 0.07 + 0.1));
    if (a <= 0.01) continue;
    const y = 760 - (760 - (622 + i * 70)) * a;
    ctx.globalAlpha = a * 0.45;
    ctx.fillStyle = 'rgba(240,250,252,0.85)';
    ctx.beginPath();
    ctx.ellipse(618 - i * 44, y + 40, 18, 7, 0, 0, 7);
    ctx.fill();
    ctx.globalAlpha = a;
    vessel(618 - i * 44, y, 0.5 - i * 0.08, '#cfd8dd', '#e8ecef');
    ctx.globalAlpha = 1;
  }

  const pct = Math.round(100 * seg(p, CRACK_AT, 0.92));
  const state = open > 0.05 ? 'SPLIT' : crackP > 0.05 ? 'CRACKING' : 'INTACT';
  chipEl.textContent = `SHEET ${String(pct).padStart(3, '0')}% · ${state}`;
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
